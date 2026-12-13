// The live field assistant's microphone tap: hands each block of samples to the page. Served from the site itself so the
// Content-Security-Policy needs no blob: scripts.
class MicTap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel && channel.length) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor("mic-tap", MicTap);
