module.exports = {
  collectCoverageFrom: [
    "src/{shared,web,mobile}/**/*.{ts,tsx}",
    "!src/shared/types/**",
    "!**/*.d.ts",
    "!src/web/main.tsx",
    "!src/web/vite.config.ts",
    "!src/mobile/index.ts",
    "!src/mobile/app.config.ts",
    "!src/mobile/{android,ios}/**",
  ],
  coverageDirectory: "build/coverage/jest",
  coverageReporters: ["json"],
  projects: [
    {
      displayName: "native",
      moduleNameMapper: {
        "^\\./(network|crossovers)\\.js$": "<rootDir>/src/shared/network/$1",
      },
      preset: "jest-expo",
      testMatch: ["<rootDir>/tests/jest/**/*.test.[jt]s?(x)"],
      testPathIgnorePatterns: ["/node_modules/", "\\.web\\.test\\."],
      setupFilesAfterEnv: ["<rootDir>/tests/jest/setup.ts"],
      clearMocks: true,
    },
    {
      preset: "jest-expo/web",
      moduleNameMapper: {
        "^\\./(network|crossovers)\\.js$": "<rootDir>/src/shared/network/$1",
      },
      testMatch: ["<rootDir>/tests/jest/**/*.web.test.[jt]s?(x)"],
      clearMocks: true,
    },
  ],
};
