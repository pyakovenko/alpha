import { useEffect, useState } from "react";
import { useZoho } from "./hooks/ZohoContext";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FaPaperPlane, FaSpinner, FaExclamationTriangle, FaSms, FaViber } from "react-icons/fa";
import "./App.css";

// ВАШІ НАЛАШТУВАННЯ (Default values)
const ALPHA_KEY = "4ba66c85-7363-4505-a26c-a355b81a766a";
const DEFAULT_SENDER_SMS = "AlphaSMS"; 
const DEFAULT_SENDER_VIBER = "AlphaSMS";

function App() {
  const { zohoReady, zohoData, zohoObj } = useZoho();
  
  // State variables
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState<"sms" | "viber">("sms");
  const [sender, setSender] = useState(DEFAULT_SENDER_SMS);
  
  // Viber specific states
  const [viberImage, setViberImage] = useState("");
  const [viberBtnText, setViberBtnText] = useState("Детальніше");
  const [viberBtnUrl, setViberBtnUrl] = useState("https://");

  const [loading, setLoading] = useState(false);
  const [contactName, setContactName] = useState("");
  const [isError, setIsError] = useState(false);

  // Зміна дефолтного підпису при зміні каналу
  useEffect(() => {
    if (channel === 'sms') setSender(DEFAULT_SENDER_SMS);
    else setSender(DEFAULT_SENDER_VIBER);
  }, [channel]);

  // 1. Отримання даних при завантаженні
  useEffect(() => {
    const fetchDealData = async () => {
      if (!zohoReady || !zohoObj || !zohoData.EntityId) return;

      try {
        console.log("Fetching Record:", zohoData.EntityId);
        const dealResp = await zohoObj.CRM.API.getRecord({
          Entity: zohoData.Entity,
          RecordID: zohoData.EntityId,
        });

        if (dealResp.data && dealResp.data[0]) {
            const deal = dealResp.data[0];
            const contact = deal.Contact_Name;

            if (contact && contact.id) {
                setContactName(contact.name);
                const contactResp = await zohoObj.CRM.API.getRecord({
                    Entity: "Contacts",
                    RecordID: contact.id,
                });
                
                if(contactResp.data && contactResp.data[0]) {
                    const contactData = contactResp.data[0];
                    const foundPhone = contactData.Mobile || contactData.Phone || "";
                    setPhone(foundPhone.replace(/[^0-9]/g, ""));
                }
            } else {
                const fallbackPhone = deal.Mobile || deal.Phone || "";
                setPhone(fallbackPhone.replace(/[^0-9]/g, ""));
                if(!fallbackPhone) toast.warn("Телефон не знайдено в угоді");
            }
        }
      } catch (error) {
        console.error("Error fetching data", error);
      }
    };

    fetchDealData();
  }, [zohoReady, zohoData, zohoObj]);

  // 2. Функція відправки
  const handleSend = async () => {
    if (!phone || !message) {
      toast.error("Введіть номер та текст");
      return;
    }

    setLoading(true);

    const msgId = Math.floor(Math.random() * 1000000);

    // Формуємо об'єкт message data в залежності від каналу
    let messageData: any = {
        id: msgId,
        phone: Number(phone),
    };

    if (channel === 'sms') {
        messageData.type = "sms";
        messageData.sms_message = message;
        messageData.sms_signature = sender;
    } else {
        // Структура для Viber (згідно стандартного API AlphaSMS, може потребувати уточнення в доках)
        messageData.type = "viber";
        messageData.viber_message = message;
        messageData.viber_signature = sender;
        messageData.viber_lifetime = 86400; // 24 години
        if(viberImage) messageData.viber_img = viberImage;
        if(viberBtnText && viberBtnUrl) {
            messageData.viber_btn_text = viberBtnText;
            messageData.viber_btn_url = viberBtnUrl;
        }
    }

    const payload = {
      auth: ALPHA_KEY,
      data: [ messageData ]
    };

    const requestMap = {
      url: "https://alphasms.ua/api/json.php", 
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      param_type: 2,
    };

    try {
      if (zohoObj) {
        console.log("Sending payload:", JSON.stringify(payload, null, 2));
        
        const response = await zohoObj.CRM.HTTP.post(requestMap);
        console.log("FULL ZOHO RESPONSE:", response);
        
        let respBody;
        try {
            let rawData = response.response || response;
            if (typeof rawData === 'string') {
                respBody = JSON.parse(rawData);
            } else {
                respBody = rawData;
            }
        } catch(e) {
            console.warn("Parsing Error", e);
            respBody = response;
        }

        console.log("Parsed Body:", respBody);

        if (respBody && respBody.success === 1) {
             toast.success(`${channel.toUpperCase()} успішно відправлено!`);
             setMessage(""); 
        } 
        else if (respBody && respBody.error) {
             toast.error("Помилка AlphaSMS: " + respBody.error);
        }
        else if (respBody && respBody.data && Array.isArray(respBody.data) && respBody.data[0]?.error) {
             toast.error("Помилка доставки: " + respBody.data[0].error);
        }
        else {
             if(response.code === 200 || response.status === 200) {
                 toast.info("Запит надіслано. Перевірте статус.");
             } else {
                 toast.warning("Невідома відповідь сервера.");
             }
        }
      }
    } catch (err) {
      console.error("CRITICAL ERROR:", err);
      toast.error("Помилка з'єднання");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
        if (!zohoReady) setIsError(true);
    }, 5000); 
    return () => clearTimeout(timer);
  }, [zohoReady]);

  if (!zohoReady) {
    if (isError) {
        return (
            <div className="loading-container error">
                <FaExclamationTriangle className="icon-error" />
                <p>Не вдалося підключитися до Zoho SDK.</p>
            </div>
        )
    }
    return (
      <div className="loading-container">
        <FaSpinner className="spinner" />
        <p>Підключення...</p>
      </div>
    );
  }

  return (
    <div className="widget-container">
      <ToastContainer position="top-center" autoClose={3000} hideProgressBar={true} />
      
      <div className="header">
        <h2>AlphaSMS</h2>
        {contactName && <span className="contact-badge">{contactName}</span>}
      </div>

      <div className="form-group">
        <label>Канал відправки</label>
        <div className="channel-switch">
            <button 
                className={`channel-btn ${channel === 'sms' ? 'active' : ''}`}
                onClick={() => setChannel('sms')}
            >
                <FaSms /> SMS
            </button>
            <button 
                className={`channel-btn ${channel === 'viber' ? 'active' : ''}`}
                onClick={() => setChannel('viber')}
            >
                <FaViber /> Viber
            </button>
        </div>
      </div>

      <div className="form-group">
        <label>Відправник (Альфа-ім'я)</label>
        <input
          type="text"
          value={sender}
          onChange={(e) => setSender(e.target.value)}
          placeholder="Наприклад: AlphaSMS"
        />
      </div>

      <div className="form-group">
        <label>Номер телефону</label>
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="380XX..."
        />
      </div>

      <div className="form-group">
        <label>Текст повідомлення</label>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={`Введіть текст ${channel.toUpperCase()}...`}
        />
        <div className="char-count">{message.length} символів</div>
      </div>

      {channel === 'viber' && (
        <div className="viber-options">
            <h3 className="section-title">Опції Viber</h3>
            <div className="form-group">
                <label>URL Картинки (опціонально)</label>
                <input
                    type="text"
                    value={viberImage}
                    onChange={(e) => setViberImage(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                />
            </div>
            <div className="form-group">
                <label>Текст кнопки</label>
                <input
                    type="text"
                    value={viberBtnText}
                    onChange={(e) => setViberBtnText(e.target.value)}
                />
            </div>
            <div className="form-group">
                <label>Посилання кнопки</label>
                <input
                    type="text"
                    value={viberBtnUrl}
                    onChange={(e) => setViberBtnUrl(e.target.value)}
                    placeholder="https://mysite.com"
                />
            </div>
        </div>
      )}

      <button className="send-btn" onClick={handleSend} disabled={loading}>
        {loading ? <FaSpinner className="spinner" /> : <FaPaperPlane />}
        {loading ? " Відправка..." : ` Надіслати ${channel.toUpperCase()}`}
      </button>
    </div>
  );
}

export default App;