/* global self */
// A deliberately small install shell. BayadPo remains a network-first app;
// this worker exists so the browser can offer the install prompt.
self.addEventListener("fetch", () => {});
