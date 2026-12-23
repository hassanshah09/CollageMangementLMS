// Create a speech-quality copy. The caller retains the source File unchanged.
export async function compactAudio(file: File, limit = 2 * 1024 * 1024) {
  if (file.size > 32 * 1024 * 1024) throw Error('MP3 exceeds 32 MB. Use a link or shorter clips.');
  const player = document.createElement('audio');
  player.src = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      player.onloadedmetadata = () => resolve();
      player.onerror = () => reject(Error('Cannot read this MP3.'));
      player.preload = 'metadata';
    });
    if (!Number.isFinite(player.duration) || player.duration > 1000)
      throw Error('Split the audio into shorter clips for a 2 MB upload.');
  } finally {
    URL.revokeObjectURL(player.src);
  }
  const rate = 16000;
  const source = await new OfflineAudioContext(1, 1, rate).decodeAudioData(await file.arrayBuffer());
  const kbps = [64, 48, 40, 32, 24, 16].find(
    (k) => k * 125 * (source.duration + 0.25) < Math.min(limit, file.size),
  );
  if (!kbps) throw Error('For a smaller copy, use shorter clips or share the original by link.');
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const encoder = new Mp3Encoder(1, rate, kbps);
  const chunks: BlobPart[] = [];
  const left = source.getChannelData(0),
    right = source.numberOfChannels > 1 ? source.getChannelData(1) : left;
  for (let i = 0; i < source.length; i += 1152) {
    const samples = new Int16Array(Math.min(1152, source.length - i));
    for (let j = 0; j < samples.length; j++)
      samples[j] = Math.max(-32768, Math.min(32767, (left[i + j] + right[i + j]) * 16384));
    chunks.push(new Uint8Array(encoder.encodeBuffer(samples)));
    if (i % (1152 * 64) === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  chunks.push(new Uint8Array(encoder.flush()));
  const out = new Blob(chunks, { type: 'audio/mpeg' });
  if (!out.size || out.size > limit || out.size >= file.size)
    throw Error('Could not reduce this file safely. Try a shorter clip.');
  return out;
}
