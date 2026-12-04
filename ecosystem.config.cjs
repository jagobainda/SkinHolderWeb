module.exports = {
    apps: [
        {
            name: "skinholderweb",
            script: "./dist/server/entry.mjs",
            exec_mode: "fork",
            instances: 1,
            env: { HOST: "127.0.0.1", PORT: 4321 },
        },
    ],
};
