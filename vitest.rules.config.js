// 보안 규칙 테스트 전용 설정 (npm run test:rules)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 20000,
  },
});
