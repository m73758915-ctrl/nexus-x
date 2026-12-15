/* Skulpt 1.2.0 is distributed here under its bundled license. */
importScripts('./skulpt.min.js', './skulpt-stdlib.js');
const standard = new Set(['src/builtin/sys.js', 'src/lib/math.js', 'src/lib/random.js', 'src/lib/re.js', 'src/lib/functools.py', 'src/lib/itertools.js']);
const limit = 16000;
self.onmessage = async ({ data }) => {
  const { code } = data;
  if (typeof code !== 'string' || code.length > 16000) return;
  let output = '';
  Sk.configure({
    output: (text) => { output = (output + String(text).slice(0, limit)).slice(0, limit); },
    read: (path) => {
      if (!standard.has(path) || !Object.hasOwn(Sk.builtinFiles.files, path)) throw Error('Module unavailable');
      return Sk.builtinFiles.files[path];
    },
    inputfun: () => { throw Error('Interactive input is not supported'); },
    __future__: Sk.python3,
    execLimit: 2200,
  });
  self.postMessage({ status: 'running' });
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, code, true));
    self.postMessage({ status: 'ok', output, clipped: output.length === limit });
  } catch (error) {
    const detail = String(error).slice(0, 1800);
    self.postMessage({ status: detail.startsWith('TimeLimitError:') ? 'timeout' : 'error', output, detail });
  }
};
