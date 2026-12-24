#!/usr/bin/env bash
set -euo pipefail

script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fixture_directory="$(mktemp -d)"
trap 'rm -rf "${fixture_directory}"' EXIT

cat > "${fixture_directory}/docker" <<'FAKE_DOCKER'
#!/usr/bin/env bash
set -euo pipefail

state_directory="$(dirname "$0")"

case "$*" in
  "compose ps -q frontend")
    if [[ -e "${state_directory}/started" ]]; then
      printf '%s\n' "${FAKE_NEW_CONTAINER-new-container}"
    else
      printf '%s\n' "${FAKE_PREVIOUS_CONTAINER-previous-container}"
    fi
    ;;
  "compose up -d --no-deps frontend")
    touch "${state_directory}/started"
    exit "${FAKE_UP_EXIT:-0}"
    ;;
  "inspect --format {{.Image}} previous-container")
    printf '%s\n' "sha256:previous"
    ;;
  "inspect --format {{.Config.Image}} previous-container")
    printf '%s\n' "registry.example/front:latest"
    ;;
  "inspect --format {{.State.Status}} previous-container")
    printf '%s\n' "running"
    ;;
  "inspect --format {{.State.Status}} new-container")
    printf '%s\n' "${FAKE_STATUS:-running}"
    ;;
  "exec new-container timeout 5 wget -q -O /dev/null http://frontend:3000/home")
    printf 'x' >> "${state_directory}/attempts"
    if (($(wc -c < "${state_directory}/attempts") < ${FAKE_RESPOND_ON_ATTEMPT:-1})); then
      printf '%s\n' "wget: connection refused" >&2
      exit 1
    fi
    ;;
  "compose ps -a frontend")
    printf '%s\n' "frontend diagnostic status"
    ;;
  "compose logs --tail=100 frontend")
    printf '%s\n' "frontend diagnostic logs"
    ;;
  *)
    printf 'unexpected docker arguments: %s\n' "$*" >&2
    exit 2
    ;;
esac
FAKE_DOCKER
chmod +x "${fixture_directory}/docker"

run_check() {
  rm -f "${fixture_directory}/started" "${fixture_directory}/attempts"
  env PATH="${fixture_directory}:${PATH}" "$@" \
    bash "${script_directory}/wait-for-frontend-response.sh" 2>&1
}

expect_success() {
  local name="$1"
  shift
  if ! output="$(run_check "$@")"; then
    printf '%s: 성공해야 하는데 실패했습니다.\n%s\n' "${name}" "${output}" >&2
    exit 1
  fi
}

expect_failure() {
  local name="$1"
  shift
  if output="$(run_check "$@")"; then
    printf '%s: 실패해야 하는데 성공했습니다.\n%s\n' "${name}" "${output}" >&2
    exit 1
  fi
  expect_output "${name}" "frontend diagnostic status"
  expect_output "${name}" "frontend diagnostic logs"
}

expect_output() {
  if [[ "${output}" != *"$2"* ]]; then
    printf '%s: 출력에 "%s" 가 없습니다.\n%s\n' "$1" "$2" "${output}" >&2
    exit 1
  fi
}

expect_no_output() {
  if [[ "${output}" == *"$2"* ]]; then
    printf '%s: 출력에 "%s" 가 있으면 안 됩니다.\n%s\n' "$1" "$2" "${output}" >&2
    exit 1
  fi
}

rollback_command="docker tag sha256:previous registry.example/front:latest"

expect_success "바로 응답"
expect_output "바로 응답" "frontend 화면 응답 확인"
expect_output "바로 응답" "배포 직전 이미지: sha256:previous"
expect_no_output "바로 응답" "${rollback_command}"

expect_success "세 번째 시도에 응답" FAKE_RESPOND_ON_ATTEMPT=3

expect_success "이전 컨테이너 없는 첫 배포" FAKE_PREVIOUS_CONTAINER=

expect_failure "바로 종료" FAKE_STATUS=restarting FAKE_RESPOND_ON_ATTEMPT=99
expect_output "바로 종료" "상태: restarting"
expect_output "바로 종료" "${rollback_command}"

expect_failure "응답 없음" FAKE_RESPOND_ON_ATTEMPT=99 FRONTEND_RESPONSE_TIMEOUT_SECONDS=2
expect_output "응답 없음" "2초 안에 응답하지 않았습니다"
expect_output "응답 없음" "wget: connection refused"
expect_output "응답 없음" "${rollback_command}"

expect_failure "시작 실패" FAKE_UP_EXIT=1
expect_output "시작 실패" "시작하지 못했습니다"
expect_output "시작 실패" "${rollback_command}"

expect_failure "새 컨테이너 없음" FAKE_NEW_CONTAINER=
expect_output "새 컨테이너 없음" "실행 중인 frontend 컨테이너가 없습니다"

expect_failure "첫 배포에서 응답 없음" \
  FAKE_PREVIOUS_CONTAINER= FAKE_RESPOND_ON_ATTEMPT=99 FRONTEND_RESPONSE_TIMEOUT_SECONDS=0
expect_output "첫 배포에서 응답 없음" "되돌릴 이미지 번호가 없습니다"
expect_no_output "첫 배포에서 응답 없음" "docker tag"

echo "Frontend 응답 확인 스크립트 테스트 통과"
