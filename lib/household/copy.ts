/** Next inlines this list from the reviewed register at build time. Default closed outside Next. */
export function approved(group: "dashboard" | "times" | "child" | "provider" | "directory") {
  return process.env.KEEPWISE_DASHBOARD_COPY?.split(",").includes(group) === true;
}
