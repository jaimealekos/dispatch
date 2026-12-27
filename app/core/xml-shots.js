// Lectura de un XML xmeml v4 (Final Cut 7 / Premiere) y comparación con el vídeo.
// Extrae la frecuencia, la duración y los cortes de la primera pista de vídeo con clips activos.
import { XMLParser } from 'fast-xml-parser';

import { fpsFromRate } from './timecode.js';

export class XmlShotsError extends Error {}

const TRANSITIONS_WARNING = 'Transitions found: cut positions near them are approximate.';
const OVERLAP_WARNING = 'Overlapping clips found on the video track: check the edit.';

const INVALID_XML_MESSAGE =
  'The file is not a valid XML. Export it again from the editor as "Final Cut Pro XML".';

// Convierte un valor del XML en entero; devuelve el valor de reserva si no es numérico.
function toInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

// Busca la primera etiqueta 'sequence' en cualquier nivel del árbol parseado.
function findSequence(node) {
  if (!node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findSequence(item);
      if (found !== null && found !== undefined) return found;
    }
    return null;
  }

  if (node.sequence !== undefined) {
    const sequences = Array.isArray(node.sequence) ? node.sequence : [node.sequence];
    return sequences[0] ?? null;
  }

  for (const value of Object.values(node)) {
    const found = findSequence(value);
    if (found !== null && found !== undefined) return found;
  }
  return null;
}

// Un clipitem o una pista están activos si su enabled no es exactamente FALSE.
function isActive(node) {
  return String(node.enabled ?? '').trim().toUpperCase() !== 'FALSE';
}

// Hijos con esa etiqueta en un nodo del árbol ordenado de fast-xml-parser.
function orderedChildren(nodes, tag) {
  return nodes.filter((node) => node[tag] !== undefined).map((node) => node[tag]);
}

// Primera secuencia del árbol ordenado, con el mismo criterio que findSequence.
function findOrderedSequence(nodes) {
  const [direct] = orderedChildren(nodes, 'sequence');
  if (direct) return direct;
  for (const node of nodes) {
    for (const [tag, children] of Object.entries(node)) {
      if (tag === ':@' || !Array.isArray(children)) continue;
      const found = findOrderedSequence(children);
      if (found) return found;
    }
  }
  return null;
}

// Clips y transiciones de una pista en el orden del documento, que el árbol normal pierde.
function orderedTrackItems(xmlText, trackIndex) {
  const root = new XMLParser({ preserveOrder: true, parseTagValue: false }).parse(xmlText);
  let nodes = findOrderedSequence(root) ?? [];
  for (const tag of ['media', 'video']) nodes = orderedChildren(nodes, tag)[0] ?? [];
  const track = orderedChildren(nodes, 'track')[trackIndex] ?? [];
  const items = [];
  for (const node of track) {
    if (node.clipitem) items.push({ kind: 'clip' });
    if (node.transitionitem) {
      const text = (tag) => orderedChildren(node.transitionitem, tag)[0]?.[0]?.['#text'];
      items.push({
        kind: 'transition',
        start: toInteger(text('start'), -1),
        end: toInteger(text('end'), -1),
        alignment: String(text('alignment') ?? '').trim().toLowerCase(),
      });
    }
  }
  return items;
}

// Fotograma del corte dentro de una transición entre dos clips, según su alineación.
function cutInTransition({ start, end, alignment }) {
  if (alignment.startsWith('start')) return start;
  if (alignment.startsWith('end')) return end;
  return Math.round((start + end) / 2);
}

// Sustituye los -1 por la posición de la transición vecina. Entre dos clips manda la
// alineación; en un fundido desde o hacia negro, el clip llega hasta el borde de la transición.
function applyTransitions(clipitems, items) {
  const resolved = clipitems.map((clipitem) => ({ ...clipitem }));
  let clipIndex = -1;
  items.forEach((item, position) => {
    if (item.kind === 'clip') {
      clipIndex += 1;
      return;
    }
    if (item.start < 0 || item.end < 0) return;
    const before = items[position - 1]?.kind === 'clip' ? resolved[clipIndex] : null;
    const after = items[position + 1]?.kind === 'clip' ? resolved[clipIndex + 1] : null;
    const endsHere = before && toInteger(before.end, 0) === -1;
    const startsHere = after && toInteger(after.start, 0) === -1;
    const shared = endsHere && startsHere;
    if (endsHere) before.end = shared ? cutInTransition(item) : item.end;
    if (startsHere) after.start = shared ? cutInTransition(item) : item.start;
  });
  return resolved;
}

function touchesTransition(clipitem) {
  return toInteger(clipitem.start, 0) === -1 || toInteger(clipitem.end, 0) === -1;
}

// Resuelve los -1 que ninguna transición explica: start usa el fin del corte anterior y end el inicio del siguiente.
function resolveCuts(clipitems) {
  const cuts = clipitems.map((clipitem) => ({
    startFrame: toInteger(clipitem.start, 0),
    endFrame: toInteger(clipitem.end, 0),
  }));

  for (let i = 0; i < cuts.length; i += 1) {
    if (cuts[i].startFrame === -1) {
      const previous = cuts[i - 1];
      cuts[i].startFrame = i === 0 ? 0 : previous.endFrame === -1 ? previous.startFrame : previous.endFrame;
    }
  }

  for (let i = cuts.length - 1; i >= 0; i -= 1) {
    if (cuts[i].endFrame === -1) {
      cuts[i].endFrame = i === cuts.length - 1 ? null : cuts[i + 1].startFrame;
    }
  }

  return cuts;
}

function findVideoTrack(sequence) {
  const tracks = sequence.media?.video?.track ?? [];

  for (let index = 0; index < tracks.length; index += 1) {
    if (!isActive(tracks[index])) continue;
    const clipitems = tracks[index].clipitem ?? [];
    if (clipitems.some(isActive)) {
      return { index, clipitems };
    }
  }
  return null;
}

/** @typedef {{ startFrame: number, endFrame: number }} Cut */
/** @typedef {{ fps: number, timebase: number, ntsc: boolean, totalFrames: number,
 *             width: number, height: number, trackIndex: number, cuts: Cut[], warnings: string[] }} ParsedXml */

export function parseXmeml(xmlText) {
  if (typeof xmlText !== 'string' || !xmlText.trimStart().startsWith('<')) {
    throw new XmlShotsError(INVALID_XML_MESSAGE);
  }

  let parsed;
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      parseTagValue: false,
      isArray: (name) => name === 'track' || name === 'clipitem',
    });
    parsed = parser.parse(xmlText);
  } catch {
    throw new XmlShotsError(INVALID_XML_MESSAGE);
  }

  if (!parsed || parsed.xmeml === undefined) {
    throw new XmlShotsError('The file is not a Final Cut / Premiere XML (xmeml).');
  }

  const sequence = findSequence(parsed.xmeml);
  if (sequence === null || sequence === undefined) {
    throw new XmlShotsError('The XML has no sequence. Export the sequence, not the project bin.');
  }

  const timebase = toInteger(sequence.rate?.timebase, NaN);
  if (!Number.isFinite(timebase) || timebase <= 0) {
    throw new XmlShotsError('The XML sequence has no frame rate.');
  }

  const ntsc = String(sequence.rate?.ntsc ?? '').trim().toUpperCase() === 'TRUE';
  const fps = fpsFromRate(timebase, ntsc);
  const totalFrames = toInteger(sequence.duration, 0);

  const characteristics = sequence.media?.video?.format?.samplecharacteristics;
  const width = toInteger(characteristics?.width, 0);
  const height = toInteger(characteristics?.height, 0);

  const videoTrack = findVideoTrack(sequence);
  if (!videoTrack) {
    throw new XmlShotsError('The XML has no video clips on any track.');
  }

  const hasTransition = videoTrack.clipitems.filter(isActive).some(touchesTransition);
  const placedClips = hasTransition
    ? applyTransitions(videoTrack.clipitems, orderedTrackItems(xmlText, videoTrack.index))
    : videoTrack.clipitems;
  const resolvedCuts = resolveCuts(placedClips.filter(isActive));

  const cuts = resolvedCuts
    .map((cut) => ({
      startFrame: cut.startFrame,
      endFrame: cut.endFrame === null ? totalFrames : cut.endFrame,
    }))
    .sort((a, b) => a.startFrame - b.startFrame)
    .filter((cut) => cut.endFrame > cut.startFrame);

  let hasOverlap = false;
  let previousEnd = -Infinity;
  for (const cut of cuts) {
    if (cut.startFrame < previousEnd) hasOverlap = true;
    previousEnd = cut.endFrame;
  }

  const warnings = [];
  if (hasTransition) warnings.push(TRANSITIONS_WARNING);
  if (hasOverlap) warnings.push(OVERLAP_WARNING);

  return {
    fps,
    timebase,
    ntsc,
    totalFrames,
    width,
    height,
    trackIndex: videoTrack.index,
    cuts,
    warnings,
  };
}

export { checkVideoMatch } from './video-match.js';
