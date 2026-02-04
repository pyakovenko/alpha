import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useMemo,
} from "react";

interface RelatedList {
  id: string;
  label: string;
  associated_feature_type: string;
  associated_feature_resource: Record<string, unknown>;
}

interface ZohoData {
  Entity: string;
  EntityId: string;
  related_list?: RelatedList;
}

interface ZohoContextType {
  zohoReady: boolean;
  zohoData: ZohoData;
  zohoObj: Zoho | null;
}

// Типізація глобального об'єкта
const ZohoContext = createContext<ZohoContextType | undefined>(undefined);

interface ZohoProviderProps {
  children: ReactNode;
}

export const ZohoProvider: React.FC<ZohoProviderProps> = ({ children }) => {
  const [zohoReady, setZohoReady] = useState<boolean>(false);
  const [zohoData, setZohoData] = useState<ZohoData>({
    Entity: "",
    EntityId: "",
  });
  const [zohoObj, setZohoObj] = useState<Zoho | null>(null);

  useEffect(() => {
    /* Перевірка наявності ZOHO. 
       Якщо ZOHO undefined - значить скрипт SDK не завантажився (блокує мережа).
    */
    const initZoho = () => {
      if (window.ZOHO) {
        console.log("Initializing ZOHO SDK...");
        window.ZOHO.embeddedApp.on("PageLoad", function (data: any) {
          console.log("Zoho PageLoad Data ->", data);
          setZohoData(data);
          setZohoReady(true);
        });
        
        setZohoObj(window.ZOHO);
        window.ZOHO.embeddedApp.init().then(() => {
            console.log("ZOHO SDK Init Promise Resolved");
        });
      } else {
        console.warn("window.ZOHO is undefined. Waiting...");
      }
    };

    // Чекаємо трохи, щоб переконатися, що скрипт встиг розпарситись
    const timer = setTimeout(initZoho, 500);
    return () => clearTimeout(timer);
  }, []);

  const value = useMemo(
    () => ({
      zohoReady,
      zohoData,
      zohoObj,
    }),
    [zohoReady, zohoData, zohoObj]
  );

  return <ZohoContext.Provider value={value}>{children}</ZohoContext.Provider>;
};

export const useZoho = (): ZohoContextType => {
  const context = useContext(ZohoContext);
  if (!context) {
    throw new Error("useZoho must be used within a ZohoProvider");
  }
  return context;
};