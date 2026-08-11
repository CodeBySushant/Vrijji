/**
 * PM2 process definition.
 *
 *   pm2 start deploy/ecosystem.config.cjs --env production
 *   pm2 save && pm2 startup
 *
 * One process, not a cluster. The in-memory caches (part cache, boodmo
 * responses, ops fallback) are per-process, so a second worker would hold a
 * different view of them. Add workers only once every cache is in MySQL.
 */
module.exports = {
  apps: [
    {
      name: 'vrijji',
      cwd: '/var/www/vrijji/server',
      script: 'src/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      // A restart loop from a bad config should stop, not hammer the box.
      min_uptime: '20s',
      max_memory_restart: '400M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      error_file: '/var/log/vrijji/error.log',
      out_file: '/var/log/vrijji/out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
