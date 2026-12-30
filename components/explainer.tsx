"use client";

import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function Block({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-border sm:p-6">
      <h3 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
        <span className={cn("size-2.5 shrink-0 rounded-full", color)} />
        {title}
      </h3>
      <div className="mt-3 space-y-3 text-[17px] leading-relaxed text-foreground/90">{children}</div>
    </section>
  );
}

const RENTA_EXAMPLES = [
  { profit: "€ 6.000", real: "€ 0", paid: "€ 1.200", result: "€ 1.200 terug", good: true },
  { profit: "€ 30.000", real: "€ 5.500", paid: "€ 6.000", result: "€ 500 terug", good: true },
  { profit: "€ 40.000", real: "€ 8.700", paid: "€ 8.000", result: "€ 700 bijbetalen", good: false },
];

function ExplainerNl() {
  return (
    <div className="space-y-4">
      <Block title="Wat betaal je allemaal?" color="bg-indigo-500">
        <p>Als autónomo betaal je precies drie dingen:</p>
        <ol className="list-decimal space-y-2 pl-6">
          <li>
            <strong>Per kwartaal:</strong> IVA (Modelo 303) en een voorschot op je inkomstenbelasting (Modelo 130).
          </li>
          <li>
            <strong>Per maand:</strong> de cuota autónomos voor je sociale zekerheid.
          </li>
          <li>
            <strong>Eén keer per jaar (juni):</strong> de Renta, de eindafrekening van je inkomstenbelasting.
          </li>
        </ol>
        <p>Meer niet. Andere belastingen zoals IAE betaal je als autónomo niet.</p>
      </Block>

      <Block title="IVA (Modelo 303) – de btw" color="bg-violet-600">
        <p>
          De IVA die je op je facturen rekent, draag je af. De IVA die je zelf betaalt op zakelijke kosten, krijg je
          terug. Het verschil betaal je per kwartaal.
        </p>
        <p>
          <strong>Factureer je aan bedrijven in een ander EU-land?</strong> Dan is de IVA verlegd: je rekent 0%, en
          betaalt dus ook (bijna) niets. Je dient dan wel elk kwartaal de <strong>Modelo 349</strong> in: een lijstje
          van je EU-klanten.
        </p>
      </Block>

      <Block title="Voorschot inkomstenbelasting (Modelo 130)" color="bg-violet-600">
        <p>
          Elk kwartaal betaal je <strong>20% van je winst</strong> (inkomsten min kosten) als voorschot.
        </p>
        <p>
          <strong>Spaanse klanten</strong> houden vaak al 7% of 15% in op je factuur (retención) en betalen dat zelf
          aan de belastingdienst. Dat telt als al betaald en gaat van je 130 af. Klanten in het buitenland en
          particulieren houden niets in.
        </p>
      </Block>

      <Block title="Wat is je winst?" color="bg-slate-900">
        <p>
          <strong>Winst = gefactureerd (zonder IVA) − je zakelijke kosten.</strong> Over die winst betaal je 20%. De
          20% gaat er dus niet vanaf, maar wordt eroverheen berekend.
        </p>
        <div className="rounded-xl bg-muted p-4 font-medium tabular-nums">
          <p>Gefactureerd: € 6.000</p>
          <p>Kosten (cuota, software, telefoon): − € 500</p>
          <p className="font-semibold">Winst: € 5.500</p>
          <p>20% voorschot (130): € 1.100</p>
          <p className="font-semibold">Je houdt over: € 4.400</p>
        </div>
        <p>
          Hoe meer zakelijke kosten je invoert, hoe lager je winst en hoe minder belasting. De IVA telt niet mee: die is
          niet van jou.
        </p>
      </Block>

      <Block title="De Renta – de eindafrekening" color="bg-violet-600">
        <p>
          Je betaalt <strong>niet twee keer</strong>. De 130 is een voorschot met een vast percentage (20%). Je echte
          belasting is progressief: hoe meer je verdient, hoe hoger het percentage (19% tot 47%), en de eerste ±
          €5.550 is belastingvrij.
        </p>
        <p>
          In juni rekent de belastingdienst uit wat het echt had moeten zijn, en trekt af wat je al betaald hebt. Het
          verschil krijg je terug of betaal je bij.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-md text-left text-base">
            <thead>
              <tr className="border-b-2 font-bold">
                <th className="py-2 pr-3">Winst per jaar</th>
                <th className="py-2 pr-3">Echte belasting</th>
                <th className="py-2 pr-3">Al betaald (20%)</th>
                <th className="py-2">Renta</th>
              </tr>
            </thead>
            <tbody>
              {RENTA_EXAMPLES.map((r) => (
                <tr key={r.profit} className="border-b">
                  <td className="py-2 pr-3 font-semibold">{r.profit}</td>
                  <td className="py-2 pr-3">{r.real}</td>
                  <td className="py-2 pr-3">{r.paid}</td>
                  <td className={cn("py-2 font-bold", r.good ? "text-emerald-700" : "text-rose-700")}>{r.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rounded-xl bg-secondary p-4 font-semibold text-secondary-foreground">
          Vuistregel: onder ± € 33.000 winst krijg je meestal geld terug. Daarboven betaal je in juni bij. Moet je
          bijbetalen, dan mag je het splitsen: 60% in juni, 40% in november.
        </p>
        <p>
          <strong>Samen of apart?</strong> Als jullie allebei inkomen hebben, is apart aangifte doen meestal
          voordeliger. Laat de gestor dat narekenen.
        </p>
      </Block>

      <Block title="Cuota autónomos – geen belasting" color="bg-green-600">
        <p>
          De cuota is je <strong>sociale zekerheid</strong> (Seguridad Social), geen belasting. Je betaalt er je
          zorgverzekering, pensioen, ziektegeld en een uitkering bij stoppen (cese de actividad) mee.
        </p>
        <p>
          Het wordt <strong>niet</strong> van je belasting afgetrokken, maar telt wel als <strong>kosten</strong>. Daardoor
          wordt je winst lager en betaal je iets minder belasting (van €80 krijg je zo ± €16 terug). De app rekent dat
          automatisch mee.
        </p>
        <p>
          Het eerste jaar betaal je meestal de <strong>tarifa plana</strong> van €80 per maand. Daarna hangt de cuota
          af van je inkomen, en rekent de Seguridad Social achteraf af: je kunt dan nog bijbetalen of iets terugkrijgen.
        </p>
      </Block>

      <Block title="Hoe gebruik je deze app?" color="bg-amber-500">
        <ol className="list-decimal space-y-2 pl-6">
          <li>Doe één keer de intake.</li>
          <li>Zet elke factuur die je stuurt bij Facturen.</li>
          <li>Zet elke zakelijke uitgave (met factuur op je NIE) bij Kosten.</li>
          <li>Bovenaan zie je wat je opzij moet zetten en wanneer het betaald moet worden.</li>
          <li>Betaald? Vink het af.</li>
        </ol>
      </Block>

      <p className="text-base text-muted-foreground">
        Deze uitleg is vereenvoudigd. Twijfel je? Vraag het je gestor.
      </p>
    </div>
  );
}

const RENTA_EXAMPLES_ES = [
  { profit: "6.000 €", real: "0 €", paid: "1.200 €", result: "1.200 € a devolver", good: true },
  { profit: "30.000 €", real: "5.500 €", paid: "6.000 €", result: "500 € a devolver", good: true },
  { profit: "40.000 €", real: "8.700 €", paid: "8.000 €", result: "700 € a pagar", good: false },
];

function ExplainerEs() {
  return (
    <div className="space-y-4">
      <Block title="¿Qué tienes que pagar?" color="bg-indigo-500">
        <p>Como autónomo/a pagas exactamente tres cosas:</p>
        <ol className="list-decimal space-y-2 pl-6">
          <li>
            <strong>Cada trimestre:</strong> el IVA (modelo 303) y un pago a cuenta del IRPF (modelo 130).
          </li>
          <li>
            <strong>Cada mes:</strong> la cuota de autónomos a la Seguridad Social.
          </li>
          <li>
            <strong>Una vez al año (junio):</strong> la Renta, la liquidación final del IRPF.
          </li>
        </ol>
        <p>Nada más. Otros impuestos como el IAE no los pagas como autónomo/a.</p>
      </Block>

      <Block title="IVA (modelo 303)" color="bg-violet-600">
        <p>
          El IVA que cobras en tus facturas lo ingresas en Hacienda. El IVA que pagas en tus gastos de la actividad te
          lo deduces. La diferencia la pagas cada trimestre.
        </p>
        <p>
          <strong>¿Facturas a empresas de otro país de la UE?</strong> Entonces hay inversión del sujeto pasivo: facturas
          al 0% y casi no pagas IVA. Eso sí, cada trimestre presentas el <strong>modelo 349</strong>: la lista de tus
          clientes de la UE.
        </p>
      </Block>

      <Block title="Pago fraccionado del IRPF (modelo 130)" color="bg-violet-600">
        <p>
          Cada trimestre pagas el <strong>20% de tu beneficio</strong> (ingresos menos gastos) como pago a cuenta.
        </p>
        <p>
          <strong>Los clientes españoles</strong> (empresas y autónomos) suelen retener el 7% o el 15% de tu factura y
          lo ingresan ellos en Hacienda. Eso cuenta como ya pagado y se descuenta de tu 130. Los clientes extranjeros y
          los particulares no retienen nada.
        </p>
      </Block>

      <Block title="¿Qué es tu beneficio?" color="bg-slate-900">
        <p>
          <strong>Beneficio = lo facturado (sin IVA) − tus gastos de la actividad.</strong> Sobre ese beneficio pagas el
          20%.
        </p>
        <div className="rounded-xl bg-muted p-4 font-medium tabular-nums">
          <p>Facturado: 6.000 €</p>
          <p>Gastos (cuota, software, teléfono): − 500 €</p>
          <p className="font-semibold">Beneficio: 5.500 €</p>
          <p className="font-semibold">20% pago fraccionado (130): 1.100 €</p>
        </div>
        <p>
          Cuantos más gastos de la actividad apuntes, menor es tu beneficio y menos impuestos pagas. El IVA no cuenta:
          no es tuyo.
        </p>
      </Block>

      <Block title="La Renta – la liquidación final" color="bg-violet-600">
        <p>
          <strong>No pagas dos veces.</strong> El 130 es un pago a cuenta con un porcentaje fijo (20%). Tu impuesto
          real es progresivo: cuanto más ganas, más alto el porcentaje (del 19% al 47%), y los primeros ± 5.550 € están
          exentos.
        </p>
        <p>
          En junio Hacienda calcula lo que realmente te corresponde y resta lo que ya has pagado. La diferencia te la
          devuelven o la pagas.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-md text-left text-base">
            <thead>
              <tr className="border-b-2 font-bold">
                <th className="py-2 pr-3">Beneficio anual</th>
                <th className="py-2 pr-3">Impuesto real</th>
                <th className="py-2 pr-3">Ya pagado (20%)</th>
                <th className="py-2">Renta</th>
              </tr>
            </thead>
            <tbody>
              {RENTA_EXAMPLES_ES.map((r) => (
                <tr key={r.profit} className="border-b">
                  <td className="py-2 pr-3 font-semibold">{r.profit}</td>
                  <td className="py-2 pr-3">{r.real}</td>
                  <td className="py-2 pr-3">{r.paid}</td>
                  <td className={cn("py-2 font-bold", r.good ? "text-emerald-700" : "text-rose-700")}>{r.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rounded-xl bg-secondary p-4 font-semibold text-secondary-foreground">
          Regla general: con menos de ± 33.000 € de beneficio normalmente te devuelven dinero. Por encima, pagas en
          junio. Si sale a pagar, puedes fraccionarlo: 60% en junio y 40% en noviembre.
        </p>
        <p>
          <strong>¿Conjunta o individual?</strong> Si los dos tenéis ingresos, la declaración individual suele salir
          mejor. Que lo calcule el gestor.
        </p>
      </Block>

      <Block title="Cuota de autónomos – no es un impuesto" color="bg-green-600">
        <p>
          La cuota es tu <strong>Seguridad Social</strong>, no un impuesto. Con ella pagas la sanidad pública, la
          jubilación, la baja por enfermedad y el cese de actividad.
        </p>
        <p>
          <strong>No</strong> se descuenta de tus impuestos, pero sí cuenta como <strong>gasto</strong>. Así baja tu
          beneficio y pagas algo menos de IRPF (de cada 80 € recuperas ± 16 €). La app ya lo tiene en cuenta.
        </p>
        <p>
          El primer año normalmente pagas la <strong>tarifa plana</strong> de 80 € al mes. Después la cuota depende de
          tus ingresos y la Seguridad Social regulariza al año siguiente: puede que tengas que pagar más o que te
          devuelvan algo.
        </p>
      </Block>

      <Block title="¿Cómo se usa esta app?" color="bg-amber-500">
        <ol className="list-decimal space-y-2 pl-6">
          <li>Rellena una vez los datos iniciales.</li>
          <li>Añade cada factura que emitas en Facturas.</li>
          <li>Añade cada gasto de la actividad (con factura a tu NIE) en Gastos.</li>
          <li>Arriba ves lo que tienes que pagar y cuándo.</li>
          <li>¿Pagado? Márcalo.</li>
        </ol>
      </Block>

      <p className="text-base text-muted-foreground">
        Esta explicación está simplificada. ¿Dudas? Pregunta a tu gestor.
      </p>
    </div>
  );
}

export function Explainer() {
  const { lang } = useLang();
  return lang === "es" ? <ExplainerEs /> : <ExplainerNl />;
}
