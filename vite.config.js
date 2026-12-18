import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 링크 미리보기(오픈 그래프): 카카오톡·밴드·페이스북 등에 주소를 올리면 그림과 제목이 뜬다.
// 미리보기 그림 주소는 'https://...'로 시작하는 전체 주소여야 해서,
// 사이트를 올린 주소를 .env.local의 VITE_SITE_URL에 적어 두면 그 주소로 채운다.
const OG = {
  title: '주식 투자 시뮬레이션',
  description: '같은 자본, 다른 선택, 다른 결과. 1,000만 원으로 2020~2022년 6개 기간에 투자해 보는 고등학교 통합사회 수업용 모의투자 활동',
  image: 'og-image.jpg', // public 폴더의 그림 (1200×630)
};

function openGraph(siteUrl) {
  const base = siteUrl ? siteUrl.replace(/\/?$/, '/') : '/';
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const meta = (attr, key, content) => `<meta ${attr}="${key}" content="${esc(content)}" />`;
  return {
    name: 'open-graph',
    transformIndexHtml(html) {
      const tags = [
        meta('name', 'description', OG.description),
        meta('property', 'og:type', 'website'),
        meta('property', 'og:locale', 'ko_KR'),
        meta('property', 'og:site_name', OG.title),
        meta('property', 'og:title', OG.title),
        meta('property', 'og:description', OG.description),
        meta('property', 'og:image', base + OG.image),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('property', 'og:image:alt', `${OG.title} — 같은 자본, 다른 선택, 다른 결과`),
        ...(siteUrl ? [meta('property', 'og:url', base)] : []),
        meta('name', 'twitter:card', 'summary_large_image'),
        meta('name', 'twitter:title', OG.title),
        meta('name', 'twitter:description', OG.description),
        meta('name', 'twitter:image', base + OG.image),
      ];
      return html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
    },
  };
}

// HTML 파일 하나로 만들 때: 탭 아이콘(파비콘) 그림도 파일 안에 직접 넣는다.
function inlineIcons() {
  return {
    name: 'inline-icons',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/href="\.\/(src\/assets\/[\w-]+\.png)"/g, (_, file) =>
          `href="data:image/png;base64,${readFileSync(file).toString('base64')}"`);
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // npm run build:html → 그림·소리·코드를 모두 담은 HTML 파일 하나 (혼자 해보기 전용, 서버 없이 작동)
  if (mode === 'single') {
    return {
      plugins: [react(), inlineIcons(), openGraph(env.VITE_SITE_URL), viteSingleFile()],
      publicDir: false,
      build: { outDir: 'dist-html', assetsInlineLimit: Infinity, chunkSizeWarningLimit: 20000 },
    };
  }
  return {
    plugins: [react(), openGraph(env.VITE_SITE_URL)],
    test: {
      include: ['src/**/*.test.js', 'src/**/*.test.jsx'], // 보안 규칙 테스트(tests/rules)는 npm run test:rules로 따로 실행
    },
  };
});
