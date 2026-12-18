import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.js', 'src/**/*.test.jsx'], // 보안 규칙 테스트(tests/rules)는 npm run test:rules로 따로 실행
  },
});
