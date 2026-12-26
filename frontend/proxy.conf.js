// Proxy do ng serve: /api vai para a API. No Docker, API_URL aponta para o container hortiva-api.
module.exports = {
  '/api': {
    target: process.env.API_URL || 'http://localhost:5140',
    secure: false,
    changeOrigin: true,
  },
  // O login fica na mesma origem do app. O Keycloak monta o endereço dele pelos cabeçalhos X-Forwarded-* (xfwd).
  '/sso': {
    target: process.env.KEYCLOAK_URL || 'http://localhost:8290',
    secure: false,
    changeOrigin: true,
    xfwd: true,
  },
};
