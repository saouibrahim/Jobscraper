from __future__ import annotations

import re
from collections.abc import Iterator


COMMON_MARKET_SITES = [
    ("LinkedIn Jobs", "https://www.linkedin.com/jobs/", ["restricted", "login-oriented"]),
    ("Indeed", "https://www.indeed.com/", ["restricted", "no-public-search-api"]),
    ("Glassdoor Jobs", "https://www.glassdoor.com/Job/", ["restricted", "login-oriented"]),
    ("Jobrapido", "https://www.jobrapido.com/", ["aggregator", "verification-required"]),
]

RESTRICTED_SOURCE_AUTHORIZATION = {
    "LinkedIn Jobs": {
        "authorization_url": "https://business.linkedin.com/hire/ats-partners/partner-application",
        "documentation_url": "https://learn.microsoft.com/en-us/linkedin/talent/apply-connect/apply-connect-overview",
        "terms_url": "https://www.linkedin.com/legal/user-agreement",
        "setup_steps": [
            "Prepare JobScraper company details, website, customer count, largest customers, regions, and estimated daily active jobs.",
            "Submit the LinkedIn Talent Solutions partner application and select the approved integration that matches the agreement.",
            "Discuss the exact job-discovery use case with LinkedIn; Job Posting and Apply Connect do not automatically grant a public job-search feed.",
            "Sign the LinkedIn API agreement and record its contract or approval reference in JobScraper.",
            "Create separate LinkedIn development and production applications when LinkedIn provisions access.",
            "Implement the approved OAuth/API or licensed-feed adapter and complete LinkedIn certification before activation.",
        ],
    },
    "Indeed": {
        "authorization_url": "https://partners.indeed.com/",
        "documentation_url": "https://docs.indeed.com/",
        "terms_url": "https://docs.indeed.com/legal-terms/developer-agreement",
        "setup_steps": [
            "Apply to the Indeed partner program and describe JobScraper as a job-search publisher/automation platform.",
            "Ask Indeed which approved integration supports displaying Indeed jobs; their documented publisher option is a front-end JavaScript plugin.",
            "Accept the Indeed Developer Agreement and any product-specific API or plugin terms.",
            "After approval, use Partner Console to obtain the provisioned OAuth client ID and secret or plugin configuration.",
            "Complete Indeed verification for the exact production integration before exposing it to users.",
            "Implement only the approved API/plugin behavior, attribution, retention, and rate limits, then record the approval reference in JobScraper.",
        ],
    },
    "Glassdoor Jobs": {
        "authorization_url": "https://help.glassdoor.com/s/ContactUs?language=en_US",
        "documentation_url": "https://www.glassdoor.com/developer/index.htm",
        "terms_url": "https://www.glassdoor.com/about/terms.htm",
        "setup_steps": [
            "Contact Glassdoor and request API partner access for the exact JobScraper job-search and display use case.",
            "Provide company, product, traffic, geography, data-display, caching, and attribution details.",
            "Obtain written partner approval plus the assigned partner ID and partner key.",
            "Confirm which jobs, employers, salary, and review actions are licensed and their end-user IP/User-Agent requirements.",
            "Implement the approved REST adapter and mandatory Glassdoor attribution.",
            "Record the agreement reference and pass live job-detail, rate-limit, and retention tests before activation.",
        ],
    },
}


LOCAL_MARKET_SITES: dict[str, list[tuple[str, str]]] = {
    "France": [
        ("France Travail", "https://www.francetravail.fr/"),
        ("APEC", "https://www.apec.fr/"),
        ("HelloWork", "https://www.hellowork.com/"),
        ("Welcome to the Jungle", "https://www.welcometothejungle.com/fr"),
        ("JobTeaser", "https://www.jobteaser.com/"),
        ("Meteojob", "https://www.meteojob.com/"),
    ],
    "United Kingdom": [
        ("GOV.UK Find a job", "https://findajob.dwp.gov.uk/"),
        ("GOV.UK Find an apprenticeship", "https://www.gov.uk/apply-apprenticeship"),
        ("Reed", "https://www.reed.co.uk/jobs"),
        ("Totaljobs", "https://www.totaljobs.com/"),
        ("CV-Library", "https://www.cv-library.co.uk/"),
        ("Prospects", "https://www.prospects.ac.uk/graduate-jobs"),
    ],
    "Germany": [
        ("Bundesagentur Jobsuche", "https://www.arbeitsagentur.de/jobsuche/"),
        ("Ausbildung.de", "https://www.ausbildung.de/"),
        ("StepStone Germany", "https://www.stepstone.de/"),
        ("Jobware", "https://www.jobware.de/"),
        ("stellenanzeigen.de", "https://www.stellenanzeigen.de/"),
        ("XING Jobs", "https://www.xing.com/jobs"),
    ],
    "Netherlands": [
        ("Werk.nl", "https://www.werk.nl/"),
        ("Nationale Vacaturebank", "https://www.nationalevacaturebank.nl/"),
        ("Intermediair", "https://www.intermediair.nl/"),
        ("Jobbird", "https://www.jobbird.com/"),
        ("YoungCapital", "https://www.youngcapital.nl/"),
        ("Magnet.me", "https://magnet.me/"),
    ],
    "Ireland": [
        ("JobsIreland", "https://jobsireland.ie/"),
        ("IrishJobs", "https://www.irishjobs.ie/"),
        ("Jobs.ie", "https://www.jobs.ie/"),
        ("publicjobs", "https://publicjobs.ie/"),
        ("gradireland", "https://gradireland.com/"),
        ("Jobbio", "https://jobbio.com/"),
    ],
    "Spain": [
        ("SEPE Empleate", "https://empleate.gob.es/"),
        ("InfoJobs Spain", "https://www.infojobs.net/"),
        ("Infoempleo", "https://www.infoempleo.com/"),
        ("Tecnoempleo", "https://www.tecnoempleo.com/"),
        ("Job Today Spain", "https://jobtoday.com/es"),
        ("Turijobs", "https://www.turijobs.com/"),
    ],
    "Portugal": [
        ("IEFP", "https://iefponline.iefp.pt/"),
        ("Net-Empregos", "https://www.net-empregos.com/"),
        ("Expresso Emprego", "https://expressoemprego.pt/"),
        ("ITJobs", "https://www.itjobs.pt/"),
        ("SAPO Emprego", "https://emprego.sapo.pt/"),
        ("Landing.jobs", "https://landing.jobs/"),
    ],
    "Italy": [
        ("Cliclavoro", "https://www.cliclavoro.gov.it/"),
        ("Monster Italia", "https://www.monster.it/"),
        ("Subito Lavoro", "https://www.subito.it/annunci-italia/vendita/offerte-lavoro/"),
        ("Trovolavoro", "https://www.trovolavoro.com/"),
        ("Bakeca Lavoro", "https://www.bakeca.it/annunci/offerte-di-lavoro/"),
        ("AlmaLaurea", "https://www.almalaurea.it/"),
    ],
    "Switzerland": [
        ("Job-Room", "https://www.job-room.ch/"),
        ("jobs.ch", "https://www.jobs.ch/"),
        ("jobup.ch", "https://www.jobup.ch/"),
        ("JobScout24 Switzerland", "https://www.jobscout24.ch/"),
        ("publicjobs.ch", "https://www.publicjobs.ch/"),
        ("students.ch Jobs", "https://students.ch/jobs/"),
    ],
    "Belgium": [
        ("VDAB", "https://www.vdab.be/vindeenjob"),
        ("Le Forem", "https://www.leforem.be/"),
        ("Actiris", "https://www.actiris.brussels/"),
        ("ADG", "https://adg.be/"),
        ("Jobat", "https://www.jobat.be/"),
        ("StepStone Belgium", "https://www.stepstone.be/"),
    ],
    "Luxembourg": [
        ("ADEM", "https://adem.public.lu/"),
        ("jobs.lu", "https://www.jobs.lu/"),
        ("Moovijob", "https://www.moovijob.com/"),
        ("GovJobs Luxembourg", "https://govjobs.public.lu/"),
        ("ICTjob.lu", "https://www.ictjob.lu/"),
        ("FinanceJobs.lu", "https://www.financejobs.lu/"),
    ],
    "Sweden": [
        ("Platsbanken", "https://arbetsformedlingen.se/platsbanken/"),
        ("Jobbsafari", "https://www.jobbsafari.se/"),
        ("Jobbland", "https://jobbland.se/"),
        ("Academic Work Sweden", "https://www.academicwork.se/"),
        ("The Hub Sweden", "https://thehub.io/jobs"),
        ("Offentliga Jobb", "https://www.offentligajobb.se/"),
    ],
    "Denmark": [
        ("Jobnet", "https://jobnet.dk/"),
        ("Jobindex", "https://www.jobindex.dk/"),
        ("Workindenmark", "https://www.workindenmark.dk/"),
        ("Ofir", "https://www.ofir.dk/"),
        ("The Hub Denmark", "https://thehub.io/jobs"),
        ("Elevplads", "https://elevplads.dk/"),
    ],
    "Finland": [
        ("Job Market Finland", "https://tyomarkkinatori.fi/"),
        ("Duunitori", "https://duunitori.fi/"),
        ("Oikotie Jobs", "https://tyopaikat.oikotie.fi/"),
        ("Jobly", "https://www.jobly.fi/"),
        ("Kuntarekry", "https://www.kuntarekry.fi/"),
        ("Valtiolle", "https://valtiolle.fi/"),
    ],
    "Poland": [
        ("Praca.gov.pl", "https://oferty.praca.gov.pl/"),
        ("Pracuj.pl", "https://www.pracuj.pl/"),
        ("OLX Praca", "https://www.olx.pl/praca/"),
        ("No Fluff Jobs", "https://nofluffjobs.com/"),
        ("Just Join IT", "https://justjoin.it/"),
        ("RocketJobs", "https://rocketjobs.pl/"),
    ],
    "Czech Republic": [
        ("Urad Prace", "https://www.uradprace.cz/web/cz/volna-mista-v-cr"),
        ("Jobs.cz", "https://www.jobs.cz/"),
        ("Prace.cz", "https://www.prace.cz/"),
        ("StartupJobs", "https://www.startupjobs.cz/"),
        ("Jobspin", "https://www.jobspin.cz/"),
        ("Profesia.cz", "https://www.profesia.cz/"),
    ],
    "Austria": [
        ("AMS eJob-Room", "https://jobs.ams.at/public/emps/"),
        ("karriere.at", "https://www.karriere.at/"),
        ("StepStone Austria", "https://www.stepstone.at/"),
        ("willhaben Jobs", "https://www.willhaben.at/jobs/"),
        ("jobs.at", "https://www.jobs.at/"),
        ("hokify", "https://hokify.at/"),
    ],
    "United States": [
        ("USAJOBS", "https://www.usajobs.gov/"),
        ("CareerOneStop", "https://www.careeronestop.org/JobSearch/job-search.aspx"),
        ("ZipRecruiter", "https://www.ziprecruiter.com/jobs-search"),
        ("Monster US", "https://www.monster.com/jobs/"),
        ("Dice", "https://www.dice.com/jobs"),
        ("Handshake", "https://joinhandshake.com/"),
    ],
    "Singapore": [
        ("MyCareersFuture", "https://www.mycareersfuture.gov.sg/"),
        ("Careers@Gov", "https://jobs.careers.gov.sg/"),
        ("JobStreet Singapore", "https://sg.jobstreet.com/"),
        ("JobsDB Singapore", "https://sg.jobsdb.com/"),
        ("FastJobs Singapore", "https://www.fastjobs.sg/"),
        ("InternSG", "https://www.internsg.com/"),
    ],
    "Japan": [
        ("Hello Work", "https://www.hellowork.mhlw.go.jp/"),
        ("Mynavi", "https://tenshoku.mynavi.jp/"),
        ("Rikunabi", "https://next.rikunabi.com/"),
        ("Wantedly Japan", "https://www.wantedly.com/"),
        ("Daijob", "https://www.daijob.com/"),
        ("CareerCross", "https://www.careercross.com/"),
    ],
    "South Korea": [
        ("Work24", "https://www.work24.go.kr/"),
        ("Saramin", "https://www.saramin.co.kr/"),
        ("JobKorea", "https://www.jobkorea.co.kr/"),
        ("Incruit", "https://www.incruit.com/"),
        ("Wanted Korea", "https://www.wanted.co.kr/"),
        ("RocketPunch", "https://www.rocketpunch.com/jobs"),
    ],
    "India": [
        ("National Career Service", "https://www.ncs.gov.in/"),
        ("Naukri", "https://www.naukri.com/"),
        ("Foundit India", "https://www.foundit.in/"),
        ("Shine", "https://www.shine.com/"),
        ("Freshersworld", "https://www.freshersworld.com/"),
        ("Internshala", "https://internshala.com/"),
    ],
    "United Arab Emirates": [
        ("UAE Government Jobs", "https://u.ae/en/information-and-services/jobs"),
        ("Bayt UAE", "https://www.bayt.com/en/uae/jobs/"),
        ("GulfTalent UAE", "https://www.gulftalent.com/uae/jobs"),
        ("Naukrigulf UAE", "https://www.naukrigulf.com/jobs-in-uae"),
        ("Dubizzle Jobs", "https://dubai.dubizzle.com/jobs/"),
        ("Laimoon UAE", "https://jobs.laimoon.com/uae"),
    ],
    "Saudi Arabia": [
        ("Jadarat", "https://jadarat.sa/"),
        ("Bayt Saudi Arabia", "https://www.bayt.com/en/saudi-arabia/jobs/"),
        ("GulfTalent Saudi Arabia", "https://www.gulftalent.com/saudi-arabia/jobs"),
        ("Naukrigulf Saudi Arabia", "https://www.naukrigulf.com/jobs-in-saudi-arabia"),
        ("Mihnati", "https://www.mihnati.com/"),
        ("Sabbar", "https://sabbar.com/"),
    ],
    "Qatar": [
        ("Kawader", "https://www.kawader.gov.qa/"),
        ("Qatar Airways Careers", "https://careers.qatarairways.com/"),
        ("Bayt Qatar", "https://www.bayt.com/en/qatar/jobs/"),
        ("GulfTalent Qatar", "https://www.gulftalent.com/qatar/jobs"),
        ("Naukrigulf Qatar", "https://www.naukrigulf.com/jobs-in-qatar"),
        ("Qatar Living Jobs", "https://www.qatarliving.com/jobs"),
    ],
    "China": [
        ("Zhaopin", "https://www.zhaopin.com/"),
        ("51job", "https://www.51job.com/"),
        ("BOSS Zhipin", "https://www.zhipin.com/"),
        ("Liepin", "https://www.liepin.com/"),
        ("Lagou", "https://www.lagou.com/"),
        ("JobsDB Hong Kong", "https://hk.jobsdb.com/"),
    ],
    "Taiwan": [
        ("TaiwanJobs", "https://www.taiwanjobs.gov.tw/"),
        ("104 Job Bank", "https://www.104.com.tw/jobs/main/"),
        ("1111 Job Bank", "https://www.1111.com.tw/"),
        ("518 Job Bank", "https://www.518.com.tw/"),
        ("Cake Jobs", "https://www.cake.me/jobs"),
        ("Yourator", "https://www.yourator.co/jobs"),
    ],
    "Malaysia": [
        ("MYFutureJobs", "https://www.myfuturejobs.gov.my/"),
        ("JobStreet Malaysia", "https://my.jobstreet.com/"),
        ("Hiredly", "https://hiredly.com/"),
        ("Maukerja", "https://www.maukerja.my/"),
        ("Ricebowl", "https://www.ricebowl.my/"),
        ("FastJobs Malaysia", "https://www.fastjobs.my/"),
    ],
    "Thailand": [
        ("Thai DOE Smart Job", "https://smartjob.doe.go.th/"),
        ("JobThai", "https://www.jobthai.com/"),
        ("JobsDB Thailand", "https://th.jobsdb.com/"),
        ("JobBKK", "https://www.jobbkk.com/"),
        ("JobTopGun", "https://www.jobtopgun.com/"),
        ("WorkVenture", "https://www.workventure.com/"),
    ],
    "Indonesia": [
        ("Karirhub", "https://karirhub.kemnaker.go.id/"),
        ("JobStreet Indonesia", "https://id.jobstreet.com/"),
        ("Kalibrr Indonesia", "https://www.kalibrr.com/"),
        ("Glints Indonesia", "https://glints.com/id"),
        ("KitaLulus", "https://www.kitalulus.com/"),
        ("Dealls", "https://dealls.com/"),
    ],
    "Vietnam": [
        ("Vieclam24h", "https://vieclam24h.vn/"),
        ("VietnamWorks", "https://www.vietnamworks.com/"),
        ("TopCV", "https://www.topcv.vn/"),
        ("CareerViet", "https://careerviet.vn/"),
        ("ITviec", "https://itviec.com/"),
        ("YBOX", "https://ybox.vn/tuyen-dung"),
    ],
    "Philippines": [
        ("PhilJobNet", "https://philjobnet.gov.ph/"),
        ("JobStreet Philippines", "https://ph.jobstreet.com/"),
        ("Kalibrr Philippines", "https://www.kalibrr.com/"),
        ("Bossjob", "https://bossjob.ph/"),
        ("OnlineJobs.ph", "https://www.onlinejobs.ph/"),
        ("Mynimo", "https://www.mynimo.com/"),
    ],
}


def iter_market_source_candidates() -> Iterator[dict[str, object]]:
    for country, local_sites in LOCAL_MARKET_SITES.items():
        sites = [
            *COMMON_MARKET_SITES,
            *((name, url, ["local-market", "verification-required"]) for name, url in local_sites),
        ]
        for rank, (name, url, tags) in enumerate(sites, start=1):
            authorization = RESTRICTED_SOURCE_AUTHORIZATION.get(name, {})
            yield {
                "id": f"candidate_{_slug(country)}_{rank:02d}_{_slug(name)}",
                "name": name,
                "url": url,
                "country": country,
                "rank": rank,
                "tags": [
                    f"country:{country.lower()}",
                    "catalog-candidate",
                    "inactive-until-verified",
                    *tags,
                ],
                **authorization,
            }


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", value.casefold()).strip("_")
