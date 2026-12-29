import React from "react";
import { LEAVE_TO, STALLED_LINK, STEPS_KEY } from "./leave";

/** A link to /emergency goes back over this page's steps first. In pieces, so the wording check doesn't read code as a sentence. */
const TO_HELP = [
  'var h=e.target.closest("a[href]");',
  'if(h&&h.target!=="_blank"&&!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)',
  '&&h.origin===location.origin',
  '&&h.pathname.replace(/\\/$/,"")==="/emergency"){',
  'e.preventDefault();window.kwToHelp=true;',
  'return over(h.href,steps||0)}\n',
].join("");

/**
 * For a page that has LeavePage. It goes in the head, before the skip link, so it is ready before anything on the page can
 * be pressed: a quick tap or key press on a slow connection must not leave a step that Back would return to.
 * It is only for a page that is still loading. Someone who comes from another page here already has the scripts, so LeavePage
 * works as soon as the page shows. LeavePage removes this when it takes over. When a link names where it goes in `data-leave`, it goes there in the apps too, and the link left behind still leads back into KeepWise. It does the same as LeavePage and leaveNow, including that jump links keep Ctrl, Cmd and Shift clicks,
 * and that the page's own steps in the tab are left behind too. With `help`, links to /emergency leave them behind as well.
 */
export const EarlyLeave = ({ path, help = false }: { path: string; help?: boolean }) => <script dangerouslySetInnerHTML={{ __html: `if(location.pathname.replace(/\\/$/,"")===${JSON.stringify(path)}){window.kwEarlyLeave=function(e){
if(e.button||!e.target.closest)return;
function over(next,steps){
if(window.kwNext){window.kwNext=next;return}window.kwNext=next;
function out(){next=window.kwNext||next;window.kwNext=undefined;if(history.state)window.kwBefore={state:history.state,url:location.href};History.prototype.replaceState.call(history,null,"",next==="/"?"/?":"/");location.assign(next)}
function arrived(){if(history.state&&history.state[${JSON.stringify(STEPS_KEY)}])return;removeEventListener("popstate",arrived);clearTimeout(late);out()}
addEventListener("pageshow",function(e){if(e.persisted)location.reload()});
if(!steps)return out();
var late=setTimeout(function(){out();setTimeout(function(){removeEventListener("popstate",arrived)},1500)},1500);
addEventListener("popstate",arrived);history.go(-steps)}
var steps=history.state&&history.state[${JSON.stringify(STEPS_KEY)}];
${help ? TO_HELP : ""}var a=e.target.closest('a[href^="#"],a[data-leave]');
if(!a||!a.hasAttribute("data-leave")&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
e.preventDefault();
if(!a.hasAttribute("data-leave")){var s=history.state;location.replace(a.getAttribute("href"));return history.replaceState(s,"")}
if(window.kwLeaving)return;window.kwLeaving=true;
var to=document.documentElement.dataset.app==="1"?"/":${JSON.stringify(LEAVE_TO)},l=document.createElement("a");
l.href=to;l.rel="noreferrer";l.textContent=${JSON.stringify(STALLED_LINK)};
l.addEventListener("click",function(e){e.preventDefault();location.replace(to)},{once:true});
function show(){var b=document.body;if(document.title!==l.textContent)document.title=l.textContent;if(b.childNodes.length!==1||b.firstChild!==l){b.replaceChildren(l);l.focus()}}
show();new MutationObserver(show).observe(document,{childList:true,characterData:true,subtree:true});
var next=a.getAttribute("data-leave")||to;
if(typeof steps!=="number")return location.replace(next);
over(next,steps);
};document.addEventListener("click",window.kwEarlyLeave)}` }} />;
