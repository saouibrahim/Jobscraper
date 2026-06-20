# Job Source Market Inventory

Last reviewed: June 20, 2026.

JobScraper currently exposes 32 countries in Preferences. The internal catalog
contains ten researched job sites for every country (320 market candidates).
Popular sites are not automatically enabled merely because they exist:
login-oriented, anti-bot, private-API, or otherwise unverified sites remain
inactive until a legal and stable connector returns real job-detail URLs.

Every candidate is stored in the database-backed catalog with an access method,
verification status, permission requirement, and optional agreement reference.
Restricted sources such as LinkedIn cannot be activated with a generic browser
connector. Activation requires recorded written permission plus a verified
source-specific official API, partner feed, licensed feed, or authorized export.

The executable catalog currently adds:

- France Travail when owner credentials are configured.
- USAJOBS when owner credentials are configured.
- Adzuna for Austria, France, Germany, India, Italy, the Netherlands, Poland,
  Singapore, Spain, Switzerland, the United Kingdom, and the United States.
- Jooble worldwide when an owner API key is configured.
- Arbeitnow for Germany.
- Remotive, Remote OK, and Jobicy for remote work.
- Public employer ATS feeds for Cloudflare, Datadog, Stripe, GitLab, Twilio,
  MongoDB, Elastic, Notion, Linear, OpenAI, Mistral AI, Qonto, Alan, and
  360Learning.

## Ten Researched Sites Per Country

- **France:** LinkedIn, Indeed, Glassdoor, Jobrapido, France Travail, APEC, HelloWork, Welcome to the Jungle, JobTeaser, Meteojob.
- **United Kingdom:** LinkedIn, Indeed, Glassdoor, Jobrapido, GOV.UK Find a job, GOV.UK Find an apprenticeship, Reed, Totaljobs, CV-Library, Prospects.
- **Germany:** LinkedIn, Indeed, Glassdoor, Jobrapido, Bundesagentur Jobsuche, Ausbildung.de, StepStone, Jobware, stellenanzeigen.de, XING Jobs.
- **Netherlands:** LinkedIn, Indeed, Glassdoor, Jobrapido, Werk.nl, Nationale Vacaturebank, Intermediair, Jobbird, YoungCapital, Magnet.me.
- **Ireland:** LinkedIn, Indeed, Glassdoor, Jobrapido, JobsIreland, IrishJobs, Jobs.ie, publicjobs, gradireland, Jobbio.
- **Spain:** LinkedIn, Indeed, Glassdoor, Jobrapido, SEPE Empleate, InfoJobs, Infoempleo, Tecnoempleo, Job Today, Turijobs.
- **Portugal:** LinkedIn, Indeed, Glassdoor, Jobrapido, IEFP, Net-Empregos, Expresso Emprego, ITJobs, SAPO Emprego, Landing.jobs.
- **Italy:** LinkedIn, Indeed, Glassdoor, Jobrapido, Cliclavoro, Monster Italia, Subito Lavoro, Trovolavoro, Bakeca Lavoro, AlmaLaurea.
- **Switzerland:** LinkedIn, Indeed, Glassdoor, Jobrapido, Job-Room, jobs.ch, jobup.ch, JobScout24, publicjobs.ch, students.ch Jobs.
- **Belgium:** LinkedIn, Indeed, Glassdoor, Jobrapido, VDAB, Le Forem, Actiris, ADG, Jobat, StepStone Belgium.
- **Luxembourg:** LinkedIn, Indeed, Glassdoor, Jobrapido, ADEM, jobs.lu, Moovijob, GovJobs, ICTjob.lu, FinanceJobs.lu.
- **Sweden:** LinkedIn, Indeed, Glassdoor, Jobrapido, Platsbanken, Jobbsafari, Jobbland, Academic Work, The Hub, Offentliga Jobb.
- **Denmark:** LinkedIn, Indeed, Glassdoor, Jobrapido, Jobnet, Jobindex, Workindenmark, Ofir, The Hub, Elevplads.
- **Finland:** LinkedIn, Indeed, Glassdoor, Jobrapido, Job Market Finland, Duunitori, Oikotie Jobs, Jobly, Kuntarekry, Valtiolle.
- **Poland:** LinkedIn, Indeed, Glassdoor, Jobrapido, Praca.gov.pl, Pracuj.pl, OLX Praca, No Fluff Jobs, Just Join IT, RocketJobs.
- **Czech Republic:** LinkedIn, Indeed, Glassdoor, Jobrapido, Urad Prace, Jobs.cz, Prace.cz, StartupJobs, Jobspin, Profesia.cz.
- **Austria:** LinkedIn, Indeed, Glassdoor, Jobrapido, AMS eJob-Room, karriere.at, StepStone Austria, willhaben Jobs, jobs.at, hokify.
- **United States:** LinkedIn, Indeed, Glassdoor, Jobrapido, USAJOBS, CareerOneStop, ZipRecruiter, Monster, Dice, Handshake.
- **Singapore:** LinkedIn, Indeed, Glassdoor, Jobrapido, MyCareersFuture, Careers@Gov, JobStreet, JobsDB, FastJobs, InternSG.
- **Japan:** LinkedIn, Indeed, Glassdoor, Jobrapido, Hello Work, Mynavi, Rikunabi, Wantedly, Daijob, CareerCross.
- **South Korea:** LinkedIn, Indeed, Glassdoor, Jobrapido, Work24, Saramin, JobKorea, Incruit, Wanted, RocketPunch.
- **India:** LinkedIn, Indeed, Glassdoor, Jobrapido, National Career Service, Naukri, Foundit, Shine, Freshersworld, Internshala.
- **United Arab Emirates:** LinkedIn, Indeed, Glassdoor, Jobrapido, UAE Government Jobs, Bayt, GulfTalent, Naukrigulf, Dubizzle Jobs, Laimoon.
- **Saudi Arabia:** LinkedIn, Indeed, Glassdoor, Jobrapido, Jadarat, Bayt, GulfTalent, Naukrigulf, Mihnati, Sabbar.
- **Qatar:** LinkedIn, Indeed, Glassdoor, Jobrapido, Kawader, Qatar Airways Careers, Bayt, GulfTalent, Naukrigulf, Qatar Living Jobs.
- **China:** LinkedIn, Indeed, Glassdoor, Jobrapido, Zhaopin, 51job, BOSS Zhipin, Liepin, Lagou, JobsDB Hong Kong.
- **Taiwan:** LinkedIn, Indeed, Glassdoor, Jobrapido, TaiwanJobs, 104 Job Bank, 1111 Job Bank, 518 Job Bank, Cake, Yourator.
- **Malaysia:** LinkedIn, Indeed, Glassdoor, Jobrapido, MYFutureJobs, JobStreet, Hiredly, Maukerja, Ricebowl, FastJobs.
- **Thailand:** LinkedIn, Indeed, Glassdoor, Jobrapido, Thai DOE Smart Job, JobThai, JobsDB, JobBKK, JobTopGun, WorkVenture.
- **Indonesia:** LinkedIn, Indeed, Glassdoor, Jobrapido, Karirhub, JobStreet, Kalibrr, Glints, KitaLulus, Dealls.
- **Vietnam:** LinkedIn, Indeed, Glassdoor, Jobrapido, Vieclam24h, VietnamWorks, TopCV, CareerViet, ITviec, YBOX.
- **Philippines:** LinkedIn, Indeed, Glassdoor, Jobrapido, PhilJobNet, JobStreet, Kalibrr, Bossjob, OnlineJobs.ph, Mynimo.

The canonical URLs, country tags, rank, and verification tags live in
`services/api/app/market_source_inventory.py`.

The platform-specific application procedure for LinkedIn, Indeed, and
Glassdoor is documented in
`docs/research/restricted-source-authorization-guide.md` and is also stored on
each corresponding source-catalog record.

## Verification Rule

A candidate may be activated only when:

1. Its access terms allow the intended use.
2. It does not require login, captcha bypassing, or private API access.
3. Scrapling or an official API returns structured listings.
4. Each result contains a real job-detail/application URL.
5. Role and location relevance tests pass.
6. A conservative cadence and attribution requirement are recorded.

Stealth or captcha-bypass behavior is not an activation method. Written
permission should identify the exact API/feed, permitted fields, retention,
rate limits, attribution, and user-facing usage before its connector is built.

Run the current executable-source smoke test with:

```powershell
.\.venv\Scripts\python.exe scripts\verify-job-sources.py
```
