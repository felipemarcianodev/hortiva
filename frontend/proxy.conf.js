// Proxy do ng serve: /api vai para a API. No Docker, API_URL aponta para o container hortiva-api.
module.exports = {
  '/api': {
    target: process.env.API_URL || 'http://localhost:5140',
    secure: false,
    changeOrigin: true,
  },
};
