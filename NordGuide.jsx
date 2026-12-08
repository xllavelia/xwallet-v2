import React from "react";
import NordSheet from "./NordSheet";
import { Icon } from "./icons";
import { formatNord, formatPct } from "./nordShared";

// Встроенное руководство. Чек-лист обучения строится по живому состоянию,
// поэтому после основ он превращается в справочник.
export default function NordGuide({ state, onClose }) {
  const stats = state.stats || {};
  const build = state.build || [];
  const wires = state.wires || [];
  const inventory = state.inventory || [];

  const has = (slot) => build.some((e) => e.slotId === slot);
  const hasFamily = (family) => {
    const catalog = {};
    (state.catalog || []).forEach((d) => { catalog[d.id] = d; });
    return build.some((e) => catalog[e.componentId] && catalog[e.componentId].slotFamily === family);
  };

  const steps = [
    { id: "buy", title: "Купить первую деталь", hint: "Откройте «Магазин» и возьмите базовую материнскую плату.", done: inventory.length > 0 || build.length > 0 },
    { id: "board", title: "Установить материнскую плату", hint: "Слот «Материнская плата» в центре.", done: has("board.main") },
    { id: "psu", title: "Установить блок питания", hint: "Слот «Отсек питания» внизу.", done: has("power.0") },
    { id: "cpu", title: "Установить процессор", hint: "Слоты «Вычислитель 0/1» в верхней части.", done: hasFamily("compute") },
    { id: "cool", title: "Установить охлаждение", hint: "Слоты «Охлаждение 0/1».", done: hasFamily("cooling") },
    { id: "wire", title: "Подключить кабели", hint: "Нажмите на порт детали, затем на порт шины того же типа.", done: wires.length > 0 },
    { id: "boot", title: "Запустить сервер", hint: "Статус должен стать «В сети» (ONLINE).", done: stats.status === "online" },
    { id: "eff", title: "Достичь эффективности 50%", hint: "Уберите лишний нагрев и подключите все порты.", done: (stats.efficiency || 0) >= 50 },
  ];

  return (
    <NordSheet title="Инженерное руководство" eyebrow="NORD / РУКОВОДСТВО" onClose={onClose} className="nord-guide">
      <section className="nord-guide-hero">
        <div>
          <span className="nord-eyebrow">ОБУЧЕНИЕ</span>
          <h3>Собери свой первый сервер</h3>
          <p>NORD учится по мере сборки. Выполните шаги ниже — руководство само перейдёт в справочный режим.</p>
        </div>
        <span className="nord-guide-progress">{steps.filter((s) => s.done).length}/{steps.length}</span>
      </section>

      <ol className="nord-steps">
        {steps.map((step, i) => (
          <li key={step.id} className={"nord-step" + (step.done ? " is-done" : "")}>
            <span className="nord-step-mark">{step.done ? <Icon name="check" size={13} /> : i + 1}</span>
            <span className="nord-step-copy">
              <b>{step.title}</b>
              <small>{step.hint}</small>
            </span>
          </li>
        ))}
      </ol>

      {stats.issues && stats.issues.length > 0 && (
        <section className="nord-diagnostics">
          <span className="nord-eyebrow">ДИАГНОСТИКА</span>
          <ul>
            {stats.issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
          <div className="nord-diag-metrics">
            <span>Стабильность <b>{formatPct(stats.stability)}</b></span>
            <span>Темп. <b>{Math.round(stats.temperature || 0)}°</b></span>
            <span>Питание <b>{formatPct((stats.powerRatio || 0) * 100)}</b></span>
            <span>Доход <b>{formatNord(stats.netPerHour)}/ч</b></span>
          </div>
        </section>
      )}

      <details className="nord-acc" open>
        <summary>Первый запуск</summary>
        <div className="nord-acc-body">
          <ol>
            <li>Купите <b>материнскую плату</b> и установите её в слот «Материнская плата». Без неё остальные детали не встанут.</li>
            <li>Купите <b>блок питания</b> и поставьте в «Отсек питания». Он задаёт, сколько кабелей питания можно подключить.</li>
            <li>Поставьте <b>процессор</b> в один из слотов «Вычислитель», добавьте <b>память</b> и <b>охлаждение</b>.</li>
            <li>Подключите <b>кабель питания</b> от детали к порту блока питания и <b>кабель данных</b> к порту материнской платы.</li>
            <li>Купите хотя бы один кабель в магазине. Без кабеля соединение невозможно.</li>
            <li>Когда всё подключено, статус станет <b>«В сети» (ONLINE)</b>, и сервер начнёт генерировать NORD.</li>
          </ol>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Комплектующие</summary>
        <div className="nord-acc-body">
          <table className="nord-table">
            <tbody>
              <tr><td>Процессор / чип</td><td>Дают вычисления. Главный источник дохода, сильно греются.</td></tr>
              <tr><td>Память</td><td>Пропускная способность и стабильность обмена.</td></tr>
              <tr><td>Материнская плата</td><td>Каркас машины. Задаёт число портов данных.</td></tr>
              <tr><td>Блок питания</td><td>Мощность в ваттах и число портов питания.</td></tr>
              <tr><td>Охлаждение</td><td>Отводит тепло. Перегрев режет доход.</td></tr>
              <tr><td>Контроллер</td><td>Стабильность, дополнительные порты.</td></tr>
              <tr><td>Доп. плата / модуль</td><td>Расширяют порты, память или вычисления.</td></tr>
              <tr><td>Разъём</td><td>Ставится в слот разъёма и повышает качество всех кабелей.</td></tr>
              <tr><td>Кабель</td><td>Используется автоматически при соединении. Чем выше класс, тем лучше сигнал.</td></tr>
            </tbody>
          </table>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Установка и слоты</summary>
        <div className="nord-acc-body">
          <p>Нажмите <b>«Установить»</b> в инвентаре или перетащите деталь прямо на устройство. У каждого слота свой тип: процессор не встанет в слот памяти.</p>
          <p>Пустые совместимые слоты подсвечиваются кремовым контуром. Установка занимает слот и убирает деталь из инвентаря; при снятии она возвращается.</p>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Совместимость</summary>
        <div className="nord-acc-body">
          <p>Совместимость определяется типом слота. Кроме того, детали одного производителя и поколения дают синергию: до +4% за производителя и +2% за поколение к вычислениям.</p>
          <p>Более высокое поколение материнской платы открывает больше портов данных, но требует более качественного питания и охлаждения.</p>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Кабели и порты</summary>
        <div className="nord-acc-body">
          <p>Три типа кабелей: <b>питание</b> (pwr), <b>данные</b> (data) и <b>охлаждение</b> (cool). Соединять можно только порты одного типа.</p>
          <p>Один конец всегда у детали, второй — у шины: порты питания у блока питания, порты данных у материнской платы, порты охлаждения у системы охлаждения.</p>
          <p>Порядок: нажмите на порт детали, затем на свободный порт шины. Повторное нажатие на кабель удаляет его.</p>
          <p>Качество соединения зависит от класса кабеля, расстояния между портами и установленных разъёмов. Хорошая проводка повышает стабильность.</p>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Питание</summary>
        <div className="nord-acc-body">
          <p>Суммарное потребление всех работающих деталей не должно превышать мощность блока питания. При перегрузке машина троттлит, а при сильной — уходит в критическое состояние.</p>
          <p>Большой блок питания не даёт дохода сам по себе, но позволяет ставить более мощные процессоры и дополнительные платы.</p>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Охлаждение</summary>
        <div className="nord-acc-body">
          <p>Тепло растёт от процессоров, чипов и плат, а охлаждение его снимает. До 65° всё работает штатно, после 75° начинается троттлинг, после 95° сервер останавливается.</p>
          <p>Подключайте охлаждение к питанию: вентилятор без питания не отводит тепло. Кабель охлаждения даёт ещё +8% к его эффективности.</p>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Оптимизация</summary>
        <div className="nord-acc-body">
          <ul>
            <li>Следите за балансом: больше вычислений почти всегда значит больше тепла и ватт.</li>
            <li>Не оставляйте неподключённые детали: каждая отсутствующая линия режет стабильность.</li>
            <li>Короткие кабели между соседними портами дают лучшее качество.</li>
            <li>Разъёмы повышают качество всех соединений сразу.</li>
            <li>Память и охлаждение дешевле нового процессора, но часто дают больше прироста эффективности.</li>
          </ul>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Диагностика и ошибки</summary>
        <div className="nord-acc-body">
          <table className="nord-table">
            <tbody>
              <tr><td>Нет сети (OFFLINE)</td><td>Нет материнской платы или блока питания, либо нет кабелей.</td></tr>
              <tr><td>Нет кабеля питания / данных</td><td>Деталь установлена, но не подключена.</td></tr>
              <tr><td>Перегруз блока питания</td><td>Поставьте более мощный блок или уберите детали.</td></tr>
              <tr><td>Перегрев</td><td>Добавьте охлаждение или снизьте нагрузку.</td></tr>
              <tr><td>Нестабильная шина</td><td>Проверьте качество кабелей и заземление (разъёмы).</td></tr>
              <tr><td>Порт уже занят</td><td>У каждого порта только один кабель.</td></tr>
            </tbody>
          </table>
        </div>
      </details>

      <details className="nord-acc">
        <summary>Примеры конфигураций</summary>
        <div className="nord-acc-body">
          <p><b>Тихий старт (~$83).</b> Kestrel K1 Backplane, Kestrel K1 Core, Kestrel DDR Module, Kestrel 150W, Kestrel Air Heatsink, Basic Cable. Достаточно, чтобы увидеть первый доход и понять проводку.</p>
          <p><b>Рабочая станция (~$400).</b> Meridian M2 Fabric, Meridian M2 Core, два Meridian ECC Module, Meridian 600W, Meridian Loop, Braided Cable. Хороший баланс тепла и вычислений.</p>
          <p><b>Вычислительный узел (~$4000).</b> Sable S5 Substrate, Sable S4 Core, два Sable Cache Module, Sable 3600W, Sable Cryo Plate, Perfect Link. Максимальный доход, требует аккуратной проводки и охлаждения.</p>
        </div>
      </details>

      <p className="nord-hint">Совет: сначала соберите минимальную рабочую машину, потом улучшайте самое слабое звено.</p>
    </NordSheet>
  );
}
