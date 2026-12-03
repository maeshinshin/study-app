// The exam repo's exam.ts, provided by the integration (see integration.ts).
declare module "study-app:config" {
  const config: import("./config").ExamConfig;
  export default config;
}
