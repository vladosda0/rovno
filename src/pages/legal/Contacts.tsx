import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { trackEvent } from "@/lib/analytics";
import LegalLayout from "./LegalLayout";

// Контактная страница: ФИО ИП, реквизиты, email, телефон, адрес, часы работы.
// Покрывает требование банка 1.4 (email + телефон поддержки) и 1.7 (юр. адрес).
//
// TODO(vlad): подтвердить часы работы поддержки (сейчас стоит «10:00–19:00 МСК
// по будням»). Если канал поддержки 24/7 или иной, поправить.

/** A value with its caption under it and the prototype's icon on the left. */
function ContactRow({ icon, caption, children }: { icon: string; caption: ReactNode; children: ReactNode }) {
  const file = icon === "file-text";
  return (
    <div className="contact-data">
      <span className={file ? "contact-icon contact-icon--file" : "contact-icon"} aria-hidden="true">
        <img src={`/site/contacts/${icon}.svg`} alt="" width={file ? 32 : 24} height={file ? 32 : 24} />
      </span>
      <div className="contact-data-text">
        <div className="contact-value">{children}</div>
        <div className="contact-caption">{caption}</div>
      </div>
    </div>
  );
}

export default function Contacts() {
  useEffect(() => {
    trackEvent("legal_contacts_viewed");
  }, []);

  return (
    <LegalLayout
      title="Контакты"
      path="/contacts/"
      documentClassName="contacts-document"
      intro={
        <>
          Если у вас есть вопросы по работе сервиса «ровно», подписке, оплате или
          возврату средств, свяжитесь с нами любым удобным способом ниже.
        </>
      }
    >
      <section className="legal-section" aria-labelledby="support-title">
        <h2 id="support-title">Служба поддержки</h2>
        <div className="contact-data-list">
          <ContactRow icon="at" caption="Электронная почта">
            <a href="mailto:vlad@rovno.ai">vlad@rovno.ai</a>
          </ContactRow>
          <ContactRow icon="telephone" caption="Телефон">
            <a href="tel:+79215599969">+7 (921) 559-99-69</a>
          </ContactRow>
          <ContactRow icon="clock-circle" caption="Часы работы">
            Понедельник — пятница, 10:00–19:00 (МСК)
          </ContactRow>
        </div>
      </section>

      <section className="legal-section" id="requisites" aria-labelledby="requisites-title">
        <h2 id="requisites-title">Реквизиты</h2>
        <div className="contact-data-list">
          <ContactRow
            icon="file-text"
            caption={
              <>
                <p>ИНН 575309671587</p>
                <p>ОГРНИП 326470400066950</p>
              </>
            }
          >
            Индивидуальный предприниматель Горлов Владислав Алексеевич
          </ContactRow>
          <ContactRow icon="location-selected" caption="Юридический адрес">
            188824, Россия, Ленинградская обл., Выборгский р-н, п. Поляны,
            ул. Харалужная, д. 1
          </ContactRow>
        </div>
      </section>

      <section className="legal-section" aria-labelledby="documents-title">
        <h2 id="documents-title">Юридические документы</h2>
        <div className="legal-prose">
          <ul>
            <li>
              <Link to="/offer">Публичная оферта</Link>
            </li>
            <li>
              <Link to="/privacy">Политика конфиденциальности</Link>
            </li>
            <li>
              <Link to="/refund">Политика возврата средств</Link>
            </li>
          </ul>
        </div>
      </section>

      <section className="legal-section" aria-labelledby="payments-title">
        <h2 id="payments-title">Платежи</h2>
        <p className="legal-prose">
          Приём платежей на сайте осуществляется через сервис интернет-эквайринга{" "}
          <a href="https://www.tbank.ru" target="_blank" rel="noopener noreferrer">
            АО «ТБанк»
          </a>
          . Принимаются карты Visa, Mastercard, МИР, оплата через Систему быстрых
          платежей (СБП) и T-Pay. Кассовые чеки направляются на электронную почту в
          соответствии с Федеральным законом № 54-ФЗ.
        </p>
      </section>
    </LegalLayout>
  );
}
