import nextJest from 'next/jest.js'

// Usa o compilador SWC do Next (sem ts-jest/babel extra).
const createJestConfig = nextJest({ dir: './' })

/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'node',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  testMatch: ['<rootDir>/__tests__/**/*.test.ts'],
  // Nunca carregar .env de produção nos testes.
  setupFiles: ['<rootDir>/__tests__/setupEnv.ts']
}

export default createJestConfig(config)
