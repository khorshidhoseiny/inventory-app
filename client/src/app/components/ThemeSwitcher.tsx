import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeSwitcher() {
	const { t } = useTranslation();
	const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
	useEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
		localStorage.setItem("theme", dark ? "dark" : "light");
	}, [dark]);
	const label = t(dark ? "light" : "dark");
	const Icon = dark ? Sun : Moon;
	return (
		<Button className="inline-flex size-10 items-center justify-center p-0" aria-label={label} title={label} onClick={() => setDark((value) => !value)}>
			<Icon aria-hidden="true" className="size-4" />
		</Button>
	);
}
