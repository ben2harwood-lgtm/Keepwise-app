import React from "react";
import { LEAVE_TO } from "./leave";

/**
 * Put this before the first link on a page that has LeavePage. It runs as the page arrives, before the page's own
 * scripts are ready, so a quick tap on a slow connection doesn't leave a step that Back would return to.
 * LeavePage removes it when it takes over. It does the same as LeavePage and leaveNow, including that jump links keep Ctrl, Cmd and Shift clicks.
 */
const script = `window.kwEarlyLeave=function(e){
if(e.button||!e.target.closest)return;
var a=e.target.closest('a[href^="#"],a[data-leave]');
if(!a||!a.hasAttribute("data-leave")&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
e.preventDefault();
if(!a.hasAttribute("data-leave"))return location.replace(a.getAttribute("href"));
var r=document.documentElement,app=r.dataset.app==="1";
r.style.display="none";
location.replace(app?"/":${JSON.stringify(LEAVE_TO)});
};document.addEventListener("click",window.kwEarlyLeave);`;

export const EarlyLeave = () => <script dangerouslySetInnerHTML={{ __html: script }} />;
