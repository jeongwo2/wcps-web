# Tomcat 10.1 정적 배포

`server.xml`은 독립 정적 웹 서버 예제다. 기존 API용 Tomcat·Spring Boot 설정을 덮어쓰지 않는다. Context의 `docBase`가 저장소의 `wcps-web` 또는 배포한 동일 디렉터리를 가리키도록 설정한다.

- Host의 RewriteValve를 사용할 경우 `rewrite.config`를 `$CATALINA_BASE/conf/Catalina/localhost/rewrite.config`에 배치한다. 이 파일은 `/wcps`를 포함하는 Host 단위 규칙이다.
- `WEB-INF/web.xml` 예제의 MIME·오류 페이지 항목을 기존 `$CATALINA_BASE/conf/web.xml`에 병합한다. 기본 Servlet 설정이 있으므로 파일 전체를 대체하지 않는다.
- `META-INF/context.xml`, `WEB-INF/rewrite.config`는 별도 스테이징 웹앱에 포함하는 Context 단위 배포를 위한 대안이다. Host 방식과 동시에 설정하지 않는다.
- `/wcps/api`는 앞단 프록시에서 기존 API 서버로 전달한다. 프런트 정적 컨텍스트가 API 요청을 처리하지 않게 구성한다.

웹 루트에는 Node 도구·테스트·문서·의존성 디렉터리를 복사하지 않는다. JS/MJS MIME과 WASM MIME을 확인하고 실제 운영 환경에서 컨테이너 설정 검증 후 반영한다. 현재 로컬 실서비스 검증은 Nginx에서 수행했다.
