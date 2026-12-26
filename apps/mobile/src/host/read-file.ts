/** A file's bytes. React Native's `fetch` can't give them, but XMLHttpRequest can. */
export function readFile(path: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('GET', path.startsWith('file://') ? path : `file://${path}`);
    request.responseType = 'arraybuffer';
    request.onload = () => {
      const bytes = new Uint8Array(request.response as ArrayBuffer);
      if (bytes.length) resolve(bytes);
      else reject(new Error('The file is empty'));
    };
    request.onerror = () => reject(new Error('The file could not be read'));
    request.send();
  });
}
