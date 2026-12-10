# <img src="https://raw.githubusercontent.com/DanneG/ha-nordic-power-flow/main/custom_components/nordic_power_flow/brand/icon.png" width="48" height="48" align="middle" alt=""> Nordic Power Flow

Följ Sveriges elproduktion och förbrukning, se spotpriset per elområde och jämför med elflödena till grannländerna. På kartan följer ljuspulser och pilar flödets riktning. Linjebredden visar effekten i MW.

![Effektkartan med exempeldata](docs/effektkarta.png)

<!-- ha-marketplace:exclude-start -->
## Installera

[Öppna Nordic Power Flow i Home Assistant](https://my.home-assistant.io/redirect/hacs_repository/?owner=DanneG&repository=ha-nordic-power-flow&category=integration)

- **Home Assistant 2026.11 eller senare** — Öppna **Inställningar → Marketplace → Lägg till från länk**. Ange `https://github.com/DanneG/ha-nordic-power-flow`, välj typen **Integration** om du får frågan och tryck **Installera**. Marketplace ber dig ansluta GitHub om det är första gången du lägger till ett eget repo.
- **Home Assistant 2025.1–2026.10 med HACS** — Öppna **HACS → ⋮ → Custom repositories**. Lägg till samma adress som **Integration**, öppna **Nordic Power Flow**, välj **Download** och starta om Home Assistant.

[Home Assistants guide till Marketplace](https://www.home-assistant.io/integrations/marketplace/#custom-repositories)
<!-- ha-marketplace:exclude-end -->

## Koppla ENTSO-E och visa kartan

1. Öppna **Inställningar → Enheter och tjänster → Lägg till integration → Nordic Power Flow**. Klistra in din personliga API-nyckel från ENTSO-E Transparency Platform. Integrationen skapar sensorer för elflöden, Sveriges elutbyte, svensk effektbalans och spotpriser. Vid uppdatering används din befintliga konfiguration. [Öppna konfigurationen i Home Assistant](https://my.home-assistant.io/redirect/config_flow_start/?domain=nordic_power_flow)
2. Ladda om dashboardsidan så att webbläsaren hämtar kortet. Välj **Redigera dashboard → Lägg till kort** och sök efter **Effektkarta**. Du kan också välja **Manuellt** och klistra in raden nedan.

```yaml
type: custom:nordic-flow-card
```

Kortet följer med integrationen och registreras automatiskt. Om du har installerat den tidigare manuella versionen, ta bort dess gamla dashboardresurs `/local/nordic-flow-card.js` under **Inställningar → Dashboards → ⋮ → Resurser**, eller motsvarande post i din YAML. Ladda sedan om sidan. Befintliga kort använder samma korttyp och entitets-ID:n.

Om dashboarden visar **Custom element doesn't exist: nordic-flow-card** efter installationen, ladda om hela sidan när integrationen är aktiv. Från version 1.1.2 kan du vid behov lägga till `/nordic_power_flow/nordic-flow-card.js` under **Resurser** som **JavaScript-modul**. Sökvägen följer den installerade versionen.

Sensorerna registreras direkt vid uppstart. Den första hämtningen startar i bakgrunden när Home Assistant har startat. Tillfälliga avbrott och serverfel får ett nytt försök för de berörda riktningarna. Kortet visar vilka utlandsförbindelser som saknas om det ännu inte går att räkna ut Sveriges netto.

Behöver du en nyckel kan du begära åtkomst till REST-API:et för ditt konto på ENTSO-E Transparency Platform. Lägg sedan in nyckeln i Home Assistant. [ENTSO-E:s guide till API-nyckeln](https://transparencyplatform.zendesk.com/hc/en-us/articles/12845911031188-How-to-get-security-token)

## Om du redan använder secrets.yaml

Du kan använda YAML i stället för att lägga in nyckeln i gränssnittet. Behåll den här raden i `secrets.yaml` med din riktiga nyckel mellan citattecknen.

```yaml
entsoe_token: "din-personliga-api-nyckel"
```

Lägg följande i `configuration.yaml` och starta om Home Assistant. Har du redan `sensor:` lägger du bara till listposten under den. Om du redan har båda dessa inställningar från den manuella versionen räcker det att starta om.

```yaml
sensor:
  - platform: nordic_power_flow
    token: !secret entsoe_token
```

## Mätdata och visning

- **Sveriges effektbalans** visar rapporterad nätproduktion, förbrukning och skillnaden i MW för samma avslutade mätperiod. Positivt värde betyder överskott och negativt värde underskott. Produktionen omfattar effekt som levereras till det publika nätet. El som produceras och används bakom samma mätare kan falla utanför statistiken. Mätperioden står under beloppen och kan ligga flera timmar efter. Tryck på balansen för att följa dess historik i Home Assistant. Svensk nätproduktion summeras från de rapporterade produktionsslagen. © Fraunhofer ISE, Energy-Charts.info. [Sveriges data i Energy-Charts](https://www.energy-charts.info/charts/power/chart.htm?c=SE&l=en) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Tid med underskott** räknar hur länge den rapporterade produktionen låg under förbrukningen under de 24 timmar som slutar vid den senaste mätperiodens slut. Beräkningen använder endast intervall med både produktions- och förbrukningsdata. Vid luckor visar kortet hur mycket av dygnet som täcks.
- **Spotpriser** visas vid elområdena i kr/kWh före moms, energiskatt, påslag och nätavgifter. Välj ett svenskt elområde i prisöversikten för att se aktuellt pris samt dygnets lägsta, högsta och tidsvägda medelpris. Dygnsstatistiken kräver ett komplett marknadsdygn i svensk tid. Priset gäller den visade leveransperioden och uppdateras oberoende av mätperioderna för effekt och elutbyte. **Priser** växlar prisetiketterna på kartan. [Nord Pools dagenförepriser](https://data.nordpoolgroup.com/auction/day-ahead/prices)
- **Zoom och panorering.** Zooma med **+** och **−** eller genom att nypa med två fingrar. Med mus kan du hålla **Ctrl** (eller **⌘** på Mac) och rulla för att zooma kring pekaren. Dra för att flytta den inzoomade kartan. **Visa hela kartan** återställer översikten. När kartan har tangentbordsfokus kan du zooma med **+** och **−**, panorera med piltangenterna och återställa med **Home** eller **0**.
- **Blått** visar interna flöden. **Grönt** visar import till Sverige och **orange** visar export. Saknade mätvärden visas med en streckad grå linje. Knappen **MW** visar eller döljer värdena, och pausknappen stannar animationen.
- **Sveriges nettoimport eller nettoexport** avser de elva utlandsförbindelsernas summa för samma mätperiod. Den visas när samtliga elva har täckning. De tre interna gränserna ingår enbart i kartan och topplistan.
- **Mättiden** visas i Home Assistants tidszon. Tryck på en förbindelse för att se medeleffekten under dess senaste avslutade mätperiod. Sveriges elutbyte kan avse en tidigare period eftersom alla elva utlandsförbindelser behöver ha värden för samma tid.
- **Uppdatering och fördröjning.** Home Assistant hämtar fysiska flöden (A11) ungefär var 15:e minut. ENTSO-E anger att värden ska publiceras så snart som möjligt och senast en timme efter mätperiodens slut. Sedan visas de vid nästa lyckade hämtning. Vid hämtningen används perioder som slutade för högst två timmar sedan. [ENTSO-E om fysiska flöden](https://transparencyplatform.zendesk.com/hc/en-us/articles/16583889683476-Physical-Flows-12-1-G)
- **Exempeldata** kan visas genom att lägga till `demo: true` i kortets konfiguration när integrationen har laddats. `animated: false` startar med pausad animation, `show_values: false` döljer MW-etiketterna och `show_prices: false` döljer prisetiketterna från början.
- **Egna entitets-ID:n** kan kopplas in med `entities`. Exempelvis `entities: {se3_se4: sensor.entsoe_netto_se3_se4}` ersätter sensorn för SE3–SE4. Positiva värden betyder SE3 → SE4. På utlandsförbindelser betyder positivt flöde import till Sverige.

Kustlinjer och sjöar bygger på Natural Earth. Elområdesgränser och förbindelser är schematiskt ritade. [Natural Earth](https://www.naturalearthdata.com/)
