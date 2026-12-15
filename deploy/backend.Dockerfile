FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY backend/ruoyi-admin/target/ruoyi-admin.jar /app/ruoyi-admin.jar
COPY backend/LICENSE /app/notices/ruoyi-LICENSE
RUN useradd --system --uid 10001 ygmm && chown ygmm /app
USER ygmm
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/ruoyi-admin.jar"]
