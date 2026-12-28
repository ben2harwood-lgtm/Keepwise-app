import React from "react";
import { LEAVE_TO, STALLED_LINK } from "./leave";

/**
 * For a page that has LeavePage. It goes in the head, before the skip link, so it is ready before anything on the page can
 * be pressed: a quick tap or key press on a slow connection must not leave a step that Back would return to.
 * It is only for a page that is still loading. Someone who comes from another page here already has the scripts, so LeavePage
 * works as soon as the page shows. LeavePage removes this when it takes over. When a link names where it goes in `data-leave`, it goes there in the apps too, and the link left behind still leads back into KeepWise. It does the same as LeavePage and leaveNow, including that jump links keep Ctrl, Cmd and Shift clicks.
 */
const script = (path: string) => `if(location.pathname.replace(/\\/$/,"")===${JSON.stringify(path)}){window.kwEarlyLeave=function(e){
if(e.button||!e.target.closest)return;
var a=e.target.closest('a[href^="#"],a[data-leave]');
if(!a||!a.hasAttribute("data-leave")&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
e.preventDefault();
if(!a.hasAttribute("data-leave"))return location.replace(a.getAttribute("href"));
if(window.kwLeaving)return;window.kwLeaving=true;
var to=document.documentElement.dataset.app==="1"?"/":${JSON.stringify(LEAVE_TO)},l=document.createElement("a");
l.href=to;l.rel="noreferrer";l.textContent=${JSON.stringify(STALLED_LINK)};
l.addEventListener("click",function(e){e.preventDefault();location.replace(to)},{once:true});
function show(){var b=document.body;if(document.title!==l.textContent)document.title=l.textContent;if(b.childNodes.length!==1||b.firstChild!==l){b.replaceChildren(l);l.focus()}}
show();new MutationObserver(show).observe(document,{childList:true,characterData:true,subtree:true});
location.replace(a.getAttribute("data-leave")||to);
};document.addEventListener("click",window.kwEarlyLeave)}`;

export const EarlyLeave = ({ path }: { path: string }) => <script dangerouslySetInnerHTML={{ __html: script(path) }} />;
