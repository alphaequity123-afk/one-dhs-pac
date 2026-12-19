FROM nginx:stable-alpine
COPY public/equity-analysis/ /usr/share/nginx/html/equity-analysis/
COPY public/equity-analysis/index.html /usr/share/nginx/html/index.html
COPY toolkit-nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
