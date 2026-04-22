module.exports = {
  apps: [{
    name: "storm-harvest-server",
    script: "./server/dist/server/src/server.js",
    env: { 
      NODE_ENV: "production", 
      PORT: 3001, 
      ADMIN_PASSWORD: "secret123" 
    }
  }]
}
