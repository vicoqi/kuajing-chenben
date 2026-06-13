module.exports = {
  apps: [
    {
      name: "kuajing-chenben",
      script: ".next/standalone/server.js",
      cwd: "/root/kuajing-chenben",
      env: {
        NODE_ENV: "production",
        HOSTNAME: "0.0.0.0",
        PORT: "3000",
      },
      autorestart: true,
      max_memory_restart: "512M",
    },
  ],
};
