import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
rmSync('docs', { recursive: true, force: true });
cpSync('dist', 'docs', { recursive: true });
writeFileSync('docs/.nojekyll', '');
const html = readFileSync('dist/index.html', 'utf8');
const hd = readFileSync('src/skin/hd.b64','utf8').trim();
const single = html
  .replace('</body>', () => '<script type="application/octet-stream" id="hd-panel">' + hd + '</script></body>')
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) =>
    '<script type="module">' + readFileSync('dist/' + src.replace(/^\.\//, ''), 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) =>
    '<style>' + readFileSync('dist/' + href.replace(/^\.\//, ''), 'utf8') + '</style>');
writeFileSync('tokyo-neon.html', single);
