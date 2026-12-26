// Prueba de humo de la descarga de Mac: abre la app, transcribe una voz sintética por el
// mismo puente que usa la interfaz y guarda una captura de la ventana.
// Uso: node scripts/smoke-mac.mjs <Dispatch.app> <captura.png>
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [appPath, screenshotPath] = process.argv.slice(2);
const PORT = 9333;
const START_TIMEOUT_MS = 60000;

// Audio dentro de un contenedor MP4, como el de un vídeo; con tildes en la ruta.
function makeSpeech() {
  const dir = mkdtempSync(path.join(tmpdir(), 'dispatch-reunión-'));
  const aiff = path.join(dir, 'voice.aiff');
  const video = path.join(dir, 'entrevista.mp4');
  execFileSync('say', ['-o', aiff, 'The firefighters worked all night to control the fire near the village.']);
  execFileSync('afconvert', ['-f', 'mp4f', '-d', 'aac', aiff, video]);
  return video;
}

async function findPage() {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // La app aún no escucha: se reintenta hasta el plazo.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('La app no ha abierto su ventana a tiempo.');
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('No se ha podido conectar con la ventana.'));
  });
  let nextId = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
  };
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, (message) =>
        message.error ? reject(new Error(message.error.message)) : resolve(message.result));
      socket.send(JSON.stringify({ id, method, params }));
    });
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

const app = spawn(path.join(appPath, 'Contents/MacOS/Dispatch'), [`--remote-debugging-port=${PORT}`], {
  stdio: 'inherit',
});
try {
  const send = await connect(await findPage());
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    check(!exceptionDetails, exceptionDetails?.exception?.description ?? 'Error en la página.');
    return result.value;
  };

  const video = JSON.stringify(makeSpeech());
  const status = await evaluate('window.dsw.transcriberStatus()');
  console.log('Herramientas:', status);
  check(status.available && status.voiceAvailable, 'Faltan herramientas de transcripción.');
  check(await evaluate(`document.createElement('video').canPlayType('video/mp4; codecs="avc1.64002a"') !== ''`),
    'La app no reproduce H.264.');

  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(screenshotPath, Buffer.from(data, 'base64'));

  const voice = await evaluate(`window.dsw.voiceActivity(${video})`);
  console.log('Voz:', JSON.stringify(voice));
  check(JSON.stringify(voice).length > 4, 'No se ha detectado la voz.');

  const started = Date.now();
  const speech = await evaluate(`window.dsw.transcribe(${video}, 0, 4, null)`);
  console.log(`Transcripción (${Math.round((Date.now() - started) / 1000)} s):`, speech);
  check(/firefighters/i.test(speech.text) && /fire/i.test(speech.text), 'La transcripción no es la esperada.');
} finally {
  app.kill();
}
process.exit(0);
