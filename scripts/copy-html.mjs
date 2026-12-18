// npm run build:html 마지막 단계: 완성된 HTML을 '결과물' 폴더에 알아보기 쉬운 이름으로 복사한다.
import { copyFileSync, mkdirSync, statSync } from 'node:fs';

const from = 'dist-html/index.html';
const to = '결과물/주식투자_시뮬레이션.html';
mkdirSync('결과물', { recursive: true });
copyFileSync(from, to);
const mb = (statSync(to).size / 1024 / 1024).toFixed(1);
console.log(`\n완성: ${to} (${mb}MB) — 두 번 눌러 열면 됩니다.`);
