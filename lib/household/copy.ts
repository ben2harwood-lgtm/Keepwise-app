/** Next inlines this list from the reviewed register at build time. Default closed outside Next. */
export function approved(group: "dashboard" | "app-guides" | "times" | "child" | "provider" | "directory" | "w3-birthday" | "w3-school" | "w3-homes" | "w3-learn" | "notice" | "sharing-details" | "yearly-check-in" | "relative") {
  return process.env.KEEPWISE_DASHBOARD_COPY?.split(",").includes(group) === true;
}
