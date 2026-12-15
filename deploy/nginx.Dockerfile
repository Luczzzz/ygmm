FROM nginx:1.27.3-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY admin/dist/ /usr/share/nginx/html/admin/
COPY h5/dist/ /usr/share/nginx/html/h5/
COPY web/screen.html /usr/share/nginx/html/screen/index.html
COPY web/screen.js web/screen.css web/screen-map.svg /usr/share/nginx/html/assets/
COPY web/vendor/ /usr/share/nginx/html/assets/vendor/
COPY backend/LICENSE /usr/share/nginx/html/notices/backend-LICENSE
COPY admin/LICENSE /usr/share/nginx/html/notices/admin-LICENSE
COPY h5/LICENSE /usr/share/nginx/html/notices/h5-LICENSE
COPY THIRD_PARTY_NOTICES.md /usr/share/nginx/html/notices/THIRD_PARTY_NOTICES.md
EXPOSE 443
