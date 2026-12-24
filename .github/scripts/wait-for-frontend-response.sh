#!/usr/bin/env bash
set -euo pipefail

response_timeout_seconds="${FRONTEND_RESPONSE_TIMEOUT_SECONDS:-60}"
page_url="http://frontend:3000/home"

fail() {
  echo "ERROR: $1"
  docker compose ps -a frontend || true
  docker compose logs --tail=100 frontend || true

  if [[ -n "${previous_image}" ]]; then
    echo "배포 직전에 쓰던 이미지로 되돌리는 명령:"
    echo "  cd ${PWD}"
    echo "  docker tag ${previous_image} ${image_name}"
    echo "  docker compose up -d --no-deps frontend"
  else
    echo "배포 직전에 실행 중이던 frontend 컨테이너가 없어 되돌릴 이미지 번호가 없습니다."
  fi
  exit 1
}

previous_image=""
image_name=""
previous_container="$(docker compose ps -q frontend)"
if [[ -n "${previous_container}" ]]; then
  previous_image="$(docker inspect --format '{{.Image}}' "${previous_container}")"
  image_name="$(docker inspect --format '{{.Config.Image}}' "${previous_container}")"
  previous_status="$(docker inspect --format '{{.State.Status}}' "${previous_container}")"
  echo "배포 직전 이미지: ${previous_image} (컨테이너 상태: ${previous_status})"
fi

if ! docker compose up -d --no-deps frontend; then
  fail "frontend 컨테이너를 시작하지 못했습니다."
fi

container="$(docker compose ps -q frontend)"
if [[ -z "${container}" ]]; then
  fail "실행 중인 frontend 컨테이너가 없습니다."
fi

deadline=$((SECONDS + response_timeout_seconds))
while true; do
  status="$(docker inspect --format '{{.State.Status}}' "${container}" || echo "없음")"
  if [[ "${status}" != "running" ]]; then
    fail "frontend 컨테이너가 실행 상태가 아닙니다. 상태: ${status}"
  fi

  if response_error="$(docker exec "${container}" timeout 5 wget -q -O /dev/null "${page_url}" 2>&1)"; then
    echo "frontend 화면 응답 확인: ${page_url}"
    exit 0
  fi

  if ((SECONDS >= deadline)); then
    fail "frontend 화면이 ${response_timeout_seconds}초 안에 응답하지 않았습니다. 마지막 오류: ${response_error:-5초 동안 응답 없음}"
  fi
  sleep 1
done
