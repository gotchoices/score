import { enable } from '@libp2p/logger';
import { RTCPeerConnection } from 'react-native-webrtc';

type Link = { connectionState: string; iceConnectionState: string };
type Channel = { id: number | null; readyState: string; bufferedAmount: number; from?: string; at?: number };
type Seen = { id: number; since: number; made: number; received: number; closed: boolean; states: string[]; channels: Channel[] };

/**
 * Says, for every direct connection on this phone, how long it lasted, which states it went through,
 * how many data channels each side opened, and which code closed it.
 */
export function watchLinks(): void {
  enable('libp2p:*:error');
  const seen = new WeakMap<object, Seen>();
  let next = 0;
  const of = (link: object): Seen => {
    let s = seen.get(link);
    if (!s) seen.set(link, (s = { id: ++next, since: Date.now(), made: 0, received: 0, closed: false, states: [], channels: [] }));
    return s;
  };
  const keep = (s: Seen, channel: Channel, from: string): void => {
    channel.from = from;
    channel.at = Date.now();
    s.channels.push(channel);
  };
  /** How many channels are in each state, the oldest that isn't closed, and the highest number used. */
  const channels = (s: Seen): string => {
    const counts: Record<string, number> = {};
    for (const c of s.channels) { const key = `${c.from}-${c.readyState}`; counts[key] = (counts[key] ?? 0) + 1; }
    const left = s.channels.filter(c => c.readyState !== 'closed');
    const oldest = left.length ? ((Date.now() - Math.min(...left.map(c => c.at ?? 0))) / 1000).toFixed(1) : '-';
    return `${JSON.stringify(counts)} oldest ${oldest} s, highest id ${Math.max(...s.channels.map(c => c.id ?? -1))}, buffered ${left.reduce((sum, c) => sum + c.bufferedAmount, 0)}`;
  };
  const proto = RTCPeerConnection.prototype as unknown as {
    dispatchEvent(event: { type: string; channel?: Channel }): boolean;
    createDataChannel(...args: unknown[]): Channel;
    close(): void;
  };
  const { dispatchEvent, createDataChannel, close } = proto;
  proto.dispatchEvent = function (this: Link, event) {
    const s = of(this);
    if (event.type === 'datachannel' && event.channel) { s.received++; keep(s, event.channel, 'theirs'); }
    if (event.type === 'connectionstatechange' || event.type === 'iceconnectionstatechange') {
      const state = event.type === 'connectionstatechange' ? this.connectionState : `ice-${this.iceConnectionState}`;
      s.states.push(`${state}@${((Date.now() - s.since) / 1000).toFixed(1)}`);
    }
    return dispatchEvent.call(this, event);
  };
  proto.createDataChannel = function (this: Link, ...args) {
    const channel = createDataChannel.apply(this, args);
    const s = of(this);
    s.made++;
    keep(s, channel, 'ours');
    return channel;
  };
  proto.close = function (this: Link) {
    const s = of(this);
    if (!s.closed) {
      s.closed = true;
      const from = (new Error().stack ?? '').split('\n').slice(2, 12).map(l => l.trim().replace(/^at /, '').replace(/ \(.*/, '')).join(' < ');
      console.info(`[link ${s.id}] closed after ${((Date.now() - s.since) / 1000).toFixed(1)} s in state ${this.connectionState}/${this.iceConnectionState}; channels made ${s.made}, received ${s.received} ${channels(s)}; ${s.states.join(' ')}; by ${from}`);
    }
    return close.call(this);
  };
}
