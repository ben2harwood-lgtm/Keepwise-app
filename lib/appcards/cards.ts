/**
 * KW-APPCARDS: every card, imported statically so the dark route works on hosts without a file system.
 * To add a card: write content/appcards/cards/<slug>.json from the template in docs/APP-CARDS.md, import it here,
 * and run the appcards tests (they fail on any card file not listed here).
 */
import type { AppCard } from "./schema";
import watchState from "../../content/appcards/watch-state.json";
import type { WatchState } from "./trust";
import chatgpt from "../../content/appcards/cards/chatgpt.json";
import discord from "../../content/appcards/cards/discord.json";
import fortnite from "../../content/appcards/cards/fortnite.json";
import instagram from "../../content/appcards/cards/instagram.json";
import minecraft from "../../content/appcards/cards/minecraft.json";
import pinterest from "../../content/appcards/cards/pinterest.json";
import roblox from "../../content/appcards/cards/roblox.json";
import snapchat from "../../content/appcards/cards/snapchat.json";
import tiktok from "../../content/appcards/cards/tiktok.json";
import youtube from "../../content/appcards/cards/youtube.json";

export const appCards = [
  roblox, minecraft, fortnite, youtube, tiktok, instagram, snapchat, discord, pinterest, chatgpt,
] as AppCard[];

export const appCardsWatch = watchState as WatchState;
