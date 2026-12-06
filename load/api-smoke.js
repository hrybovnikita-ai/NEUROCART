import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 5,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1500"],
  },
};

const BASE = __ENV.BASE_URL || "http://127.0.0.1:3000";

export default function () {
  const health = http.get(`${BASE}/api/system/health`);
  check(health, {
    "health status is 200 or 401/503 in isolated env": (res) => [200, 401, 503].includes(res.status),
  });
  sleep(0.5);
}
