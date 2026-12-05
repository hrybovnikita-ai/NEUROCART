import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 5,
  duration: "20s",
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1500"],
  },
};

const BASE = __ENV.BASE_URL || "http://127.0.0.1:3000";

export default function () {
  const health = http.get(`${BASE}/api/system/health`);
  check(health, {
    "health status is 200 or 401/503 acceptable locally": (res) =>
      [200, 401, 503].includes(res.status),
  });

  const signIn = http.get(`${BASE}/sign-in`);
  check(signIn, {
    "sign-in page loads": (res) => res.status === 200,
  });

  sleep(0.5);
}
