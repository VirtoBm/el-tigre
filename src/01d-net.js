// ================= multiplayer: shared state (loaded early) =================
// Co-op over WebRTC (PeerJS). The host's browser owns the world (enemies, waves, rooms); every player
// simulates their own hero and sends its state. The rest of the netcode lives in 06b-net.js; this file only
// holds the state the FX functions consult, so it exists before anything else runs.
import { Peer } from 'peerjs';

const NET_VERSION = 2;
// Snapshots per second from the host (and hero states from the guests). 20 keeps the puppets moving smoothly
// between updates; the traffic stays small (a full co-op snapshot is a few hundred bytes).
const NET_TICK = 1 / 20;
const net = {
  active: false, host: false, client: false, inRun: false,
  id: '', code: '', peer: null, conns: new Map(), hostConn: null, status: '',
  roster: [], phase: 'tigre', name: '',
  inbox: [], fxOut: [], sendT: 0, lastHeard: new Map(),
  applying: 0, replaying: 0, origin: null,
  avatars: new Map(), nextNid: 1, byNid: new Map(), projNid: 1,
  exitWait: 0, exitInfo: null, spectate: null, waitingRoom: false, endShown: false,
  quiet: 0, efx: new Map(), lobbyOpen: false, welcomed: false, overT: false, bossClear: false, snapAt: 0, stalled: false,
};
try { net.name = (localStorage.getItem('elTigreNick') || '').slice(0, 14); } catch (e) { net.name = ''; }

// Sounds that only make sense for the player who triggered them (they are not sent to the others).
const NET_LOCAL_SFX = new Set(['heart', 'coinPick', 'coin', 'pickup', 'deny', 'ready', 'heal', 'boon', 'select', 'hover', 'back', 'ui', 'lose', 'win', 'clear', 'door', 'wave', 'kiss']);
// Called at the top of every mirrored effect: returns true when the effect must be skipped
// (we are applying someone else's change, whose own effects already reach us over the network).
function netFx(name, args) {
  if (net.applying) return true;
  if (net.inRun && !net.replaying && !net.quiet && net.fxOut.length < 240) {
    const a = Array.from(args);
    net.fxOut.push([name, currentFxLayer(), ...a.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))]);
  }
  return false;
}
function netSfx(name, x) {
  if (net.applying) return true;
  if (net.inRun && !net.replaying && !net.quiet && typeof x === 'number' && !NET_LOCAL_SFX.has(name) && net.fxOut.length < 240) net.fxOut.push(['sfx', null, name, Math.round(x * 100) / 100]);
  return false;
}
