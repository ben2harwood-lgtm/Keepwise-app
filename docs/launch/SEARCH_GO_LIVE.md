# Free-page search go-live

**Tier 1 · held by default.** Ben owns the go-live decision. This change leaves
`KEEPWISE_SEARCH_LIVE` unset. Keep it unset on previews, study builds and QA.
Crawling does not open a route, turn on charging or authorise tracking.

## Before switching on

1. Record the release commit and Ben's approval for public search on this build.
   Check the exact paths in `lib/search.ts` against the release. A new guide,
   platform, topic or trust page also needs an explicit entry after approval.
   A free parent path alone gives no search permission.
2. Check claim CLM-181 with Ben before publishing. The structured data uses
   Ben as founder and the site organisation as author. Compare headlines and
   dates with the public pages. Guide and platform dates come from `updatedAt`.
   Update the topic edit date in `components/SearchArticle.tsx` and the guides
   index date in `app/guides/page.tsx` when those catalogues change.
3. In Google Search Console, add the **Domain** property `keepwise.uk`.
   Use the verification record supplied by Google in the domain's DNS and
   confirm ownership in Search Console. In Bing Webmaster Tools, import
   the verified property or add `https://keepwise.uk/` and follow Bing's
   verification instructions. Keep verification values out of the repository.
4. Confirm the held build serves `Disallow: /` with no Allow or Sitemap
   lines, no URLs in `/sitemap.xml`, no article JSON-LD and noindex on pages.

## Approved release only

Set `NEXT_PUBLIC_APP_URL=https://keepwise.uk` and `KEEPWISE_SEARCH_LIVE=1`
at build time for the approved `KEEPWISE_RELEASE=r0` build. Rebuild and deploy
through the normal release process. R1 needs separate release approval and
has the same search limits. Leave preview, study and LAUNCH_ALL off. Clear
stale Cloudflare responses for the affected HTML, robots and sitemap if needed.

## Check through Cloudflare

Use the public hostname, signed out, with no bypass cookie. Run these GETs
only after the approved switch. Inspect the body as well as the headers.

```sh
for agent in Googlebot Bingbot OAI-SearchBot Claude-SearchBot PerplexityBot
do
  for path in /robots.txt /sitemap.xml / /guides/first-iphone /topics/ai /apps/whatsapp
  do
    printf '\n%s %s\n' "$agent" "$path"
    curl --silent --show-error --max-time 20 --include --user-agent "$agent" "https://keepwise.uk$path"
  done
done
```

- [ ] Check Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot and PerplexityBot
      individually. Expect HTTP 200 and the intended text, XML or HTML.
      Hold on redirects, login screens, challenges, 403, 429 or server errors.
- [ ] Check the wildcard robots group retains `Disallow: /`, has one exact
      Allow per sitemap path (including `/$` for home) and points to
      `https://keepwise.uk/sitemap.xml`. Reject a bare `Allow: /`.
- [ ] Compare every sitemap URL with the free list. Exclude plans, account,
      member, checkout, API, pricing, gift, study and unpublished pages.
      Check the actual HTML for a matching HTTPS canonical, no noindex in
      headers or HTML, and the three JSON-LD types on guides, topics and apps.
- [ ] A user-agent string only simulates a request. Check real Google and
      Bing fetches using their live URL inspection tools. Check available
      Cloudflare bot and security events for actual crawler outcomes on
      public paths. Record the date, crawler, public path and outcome.
      Mark missing evidence as unknown. Do not enable request logging,
      add tracking or grant access based on the user-agent string.

## Submit and monitor

In Search Console **Sitemaps** and Bing Webmaster Tools **Sitemaps**, submit
`https://keepwise.uk/sitemap.xml`. Check that both can read it. Inspect
`/guides/first-iphone`, `/guides/first-android` and `/code-word` on that
host and request indexing where available. Recheck crawl errors, selected
canonicals and indexing separately from submission.

If the wrong URLs appear or the release is withdrawn, unset
`KEEPWISE_SEARCH_LIVE`, rebuild, redeploy and repeat the held checks at
the public edge. Remove obsolete sitemap submissions. Previously indexed
URLs may persist. Escalate unintended exposure for removal and check the
route's access controls independently of robots.
