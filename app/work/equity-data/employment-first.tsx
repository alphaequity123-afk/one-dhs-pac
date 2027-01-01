import {EmploymentExplorer,WageReports} from "./employment-explorer";
import { employmentId, employmentTableau } from "@/lib/program/employment-first";
import s from "./employment-first.module.css";

// Public visualization used by DHS. Only load it on the requested dashboard.
const tableau = employmentTableau;
const files = [
  ["Employment First data by county", "Employment%20First%20Data_by%20County_tcm1053-682672.xlsx"],
  ["Employment First data by provider", "Employment%20First%20Data_by%20Provider_tcm1053-682673.xlsx"],
  ["Subminimum wage data by county", "Subminimum%20Wage%20by%20county_tcm1053-667813.xlsx#false"],
  ["Subminimum wage data by provider", "Subminimum%20Wage%20by%20provider_tcm1053-667814.xlsx#false"],
] as const;
function Workbooks({start}: {start: 0 | 2}) {
  return <ul>{files.slice(start, start+2).map(([label, file]) =>
    <li key={file}><a href={"https://mn.gov/dhs/assets/"+file}>{label} (Excel)</a></li>
  )}</ul>;
}

export default function EmploymentFirst({source, guide}: {source: string; guide: string}) {
  return <div className={"shell "+s.page} id={"agency-metric-"+employmentId}>
    <p className="crumbs"><a href="/work">Your work</a> › <a href="/work/equity-data">Equity data and dashboards</a></p>
    <h1>Employment First dashboards</h1>
    <p data-ask-evidence="">Compare earnings and employer types for Minnesotans ages 16–64 who used disability waiver services, selected mental health services or Medical Assistance for Employed Persons with Disabilities (MA-EPD). The tables cover FY 2022–2024.</p>
    <nav aria-label="Employment First data">
      <a href="#statewide">Statewide figures</a>
      <a href="#wages">14(c) wage reports</a>
      <a href="#map">Live DHS map</a>
      <a href="#files">Excel files</a>
      <a href={source}>Original DHS page ↗</a>
    </nav>
    <p>The comparison and Ask use saved FY 2022–2024 data. Check the reporting period in the <a href="#map">live DHS view</a> for updates. For a broader population, see <a href="/work/equity-data?source=minnesotans-with-disabilities-and-economic-opportunity#agency-metric-minnesotans-with-disabilities-and-economic-opportunity">employment among Minnesotans with disabilities</a>.</p>
    <EmploymentExplorer/>
    <section id="statewide" tabIndex={-1}>
      <h2>Statewide figures</h2>
      <p>Across all programs and ages in FY 2024, <strong>28,025 of 81,852 people (34.2%)</strong> had earnings. The number of earners rose 8.1% from FY 2023. Of those working, 16,332 earned at least $600 per month worked.</p>
      <p>Compare the same groups over time. If more people reported earnings, did the share working for a competitive employer also change? Ask what people wanted from work and which supports helped them get there.</p>
      <details><summary>Who is included and how DHS counts earnings</summary>
        <p>DHS combines paid claims with income records from financial eligibility data. The population includes people ages 16–64 with a paid claim in the fiscal year for disability waiver services, selected mental health services or Medical Assistance for Employed Persons with Disabilities (MA-EPD). This includes ages 16–17 even though a chart footnote uses 18–64 for “working age.”</p>
        <p>Minnesota’s Employment First policy calls for offering people the opportunity to work for competitive wages before offering other supports. An employer category alone cannot show whether someone was offered an informed choice.</p>
        <p>The four waivers are Brain Injury (BI), Community Alternative Care (CAC), Community Access for Disability Inclusion (CADI) and Developmental Disabilities (DD). DHS also lists consumer-directed community supports (CDCS), MA-EPD and mental health services. The mental health group includes targeted case management, adult rehabilitative mental health services and assertive community treatment.</p>
        <p data-ask-evidence="">County means the county of financial responsibility. Provider identifies the most recent HCBS day or employment service provider. A state fiscal year runs from July 1 through June 30. DHS divides yearly earnings by months worked, which average ten. Some values are withheld for privacy.</p>
        <p>DHS classifies the most recent employer by name. Competitive employers include businesses, schools, government, faith organizations, staffing agencies and self-employment. The provider category includes home and community-based services (HCBS) day providers, names that include a day provider and unidentified employers. A person’s service provider and their employer can be different organizations.</p>
        <p><a href={guide}>Employment First dashboards guidebook</a> · <a href="mailto:dsd.employmentfirst@state.mn.us">Email the Employment First team</a></p>
      </details>
    </section>
    <section id="wages" tabIndex={-1}>
      <h2>14(c) subminimum wage reports</h2>
      <p>These separate reports count people who received subminimum wages from August 1, 2023 through June 30, 2024. DHS updated the reports in May 2025. They provide a baseline for tracking changes in the use of subminimum wages and outcomes for people who received them.</p>
      <WageReports/>
    </section>
    <section id="map" tabIndex={-1}>
      <h2>Live DHS dashboard and county map</h2>
      <p>The map shows the share of workers in the competitive employer category. Tableau has its own filters. Selections in the tables above stay separate.</p>
      <p><a href="#explore">Return to the comparison</a> · <a href={source}>Open the dashboard at DHS ↗</a></p>
    <div className={s.view}>
      <div className={s.chart} role="region" aria-label="Interactive Employment First charts and county map" tabIndex={0}>
        <iframe src={tableau} title="Minnesota DHS Employment First dashboard with county, program and age filters"
          width="720" height="1450" referrerPolicy="no-referrer" allowFullScreen />
      </div>
    </div>
    </section>
    <section id="files" tabIndex={-1}>
      <h2>Employment First data in Excel</h2>
      <p>DHS recommends the employment workbooks for people using screen readers. The last two files cover the separate 14(c) reporting period.</p>
      <Workbooks start={0}/>
      <Workbooks start={2}/>
      <p>Minnesota established reporting for certain providers of home and community-based services under <a href="https://www.revisor.mn.gov/laws/2023/0/61/laws.1.22.0#laws.1.22.0">2023 Minnesota Laws, chapter 61, article 1, section 22</a>. See <a href="https://www.revisor.mn.gov/statutes/2026/cite/256B.4906">Minnesota Statutes § 256B.4906</a> for which providers and credentials the law covers.</p>
      <p><a href="/work/equity-data?access=limited">Browser results for 28 sources</a></p>
      <p>Source · <a href={source}>Minnesota Department of Human Services, Employment First dashboards</a></p>
    </section>
  </div>;
}
