export default {
    sourceLocale: "en",
    locales: ["en", "de", "fr"],
    fallbackLocales: { default: "en" },
    catalogs: [
        {
            path: "<rootDir>/src/locales/{locale}/messages",
            include: ["<rootDir>/src"],
            exclude: ["**/*.test.*", "**/test/**"]
        }
    ]
}
