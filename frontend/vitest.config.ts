import { configDefaults, defineConfig } from "vitest/config"
import { lingui } from "@lingui/vite-plugin"
import react from "@vitejs/plugin-react"
import { resolve } from "path"

export default defineConfig({
    plugins: [
        lingui({
            cwd: __dirname,
            macroTransform: true,
            failOnMissing: true,
            failOnCompileError: true
        }),
        react({
            jsxImportSource: "@emotion/react",
            babel: {
                plugins: ["@emotion/babel-plugin"]
            }
        })
    ],
    test: {
        environment: "jsdom",
        exclude: [...configDefaults.exclude, "e2e/**"],
        globals: true,
        pool: "threads",
        minWorkers: 1,
        maxWorkers: 2,
        isolate: true,
        sequence: {
            shuffle: false
        },
        setupFiles: ["./src/setupTests.ts"],
        testTimeout: 10000,
        hookTimeout: 10000
    },
    resolve: {
        alias: {
            "~": resolve(__dirname, "./src"),
            "@contracts": resolve(__dirname, "../backend/src/contracts")
        }
    }
})
