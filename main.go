package main

import (
	"embed"
	"encoding/json"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFS embed.FS

const varsayilanKaynak = "https://raw.githubusercontent.com/YusufKrm/Arabul/main/web/"

type kaynak struct {
	veri  []byte
	nered string
	zaman time.Time
}

var istemci = &http.Client{Timeout: 8 * time.Second}

func onbellekKlasoru() string {
	if d, err := os.UserCacheDir(); err == nil {
		p := filepath.Join(d, "Arabul")
		if os.MkdirAll(p, 0o755) == nil {
			return p
		}
	}
	return ""
}

func gecerli(ad string, b []byte) bool {
	switch ad {
	case "fiyatlar.json":
		var v struct {
			Araclar map[string]json.RawMessage `json:"araclar"`
		}
		return json.Unmarshal(b, &v) == nil && len(v.Araclar) > 0
	case "calc.js":
		return strings.Contains(string(b), "hesapla")
	}
	return len(b) > 0
}

func getir(adres, onbellek, ad string) kaynak {
	if resp, err := istemci.Get(adres + ad); err == nil {
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 5<<20))
		if resp.StatusCode == http.StatusOK && gecerli(ad, b) {
			if onbellek != "" {
				_ = os.WriteFile(filepath.Join(onbellek, ad), b, 0o644)
			}
			return kaynak{b, "guncel", time.Now()}
		}
	}
	if onbellek != "" {
		p := filepath.Join(onbellek, ad)
		if b, err := os.ReadFile(p); err == nil && gecerli(ad, b) {
			st, _ := os.Stat(p)
			return kaynak{b, "kayitli", st.ModTime()}
		}
	}
	b, _ := webFS.ReadFile("web/" + ad)
	return kaynak{b, "gomulu", time.Time{}}
}

func tarayiciAc(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}

func main() {
	adres := varsayilanKaynak
	if v := os.Getenv("ARABUL_KAYNAK"); v != "" {
		adres = v
	}
	onbellek := onbellekKlasoru()

	var fiyat, kod kaynak
	var wg sync.WaitGroup
	wg.Add(2)
	go func() { defer wg.Done(); fiyat = getir(adres, onbellek, "fiyatlar.json") }()
	go func() { defer wg.Done(); kod = getir(adres, onbellek, "calc.js") }()
	wg.Wait()

	sub, _ := fs.Sub(webFS, "web")
	var mu sync.Mutex
	sonNabiz := time.Now()

	sun := func(w http.ResponseWriter, tur string, b []byte) {
		w.Header().Set("Content-Type", tur)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(b)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/fiyatlar.json", func(w http.ResponseWriter, r *http.Request) {
		sun(w, "application/json; charset=utf-8", fiyat.veri)
	})
	mux.HandleFunc("/calc.js", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("kaynak") == "gomulu" {
			b, _ := webFS.ReadFile("web/calc.js")
			sun(w, "text/javascript; charset=utf-8", b)
			return
		}
		sun(w, "text/javascript; charset=utf-8", kod.veri)
	})
	mux.HandleFunc("/durum", func(w http.ResponseWriter, r *http.Request) {
		d := map[string]any{"fiyatKaynagi": fiyat.nered, "kodKaynagi": kod.nered}
		if !fiyat.zaman.IsZero() {
			d["indirilme"] = fiyat.zaman.Format(time.RFC3339)
		}
		b, _ := json.Marshal(d)
		sun(w, "application/json; charset=utf-8", b)
	})
	mux.HandleFunc("/nabiz", func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		sonNabiz = time.Now()
		mu.Unlock()
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/favicon.ico", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })
	mux.Handle("/", http.FileServer(http.FS(sub)))

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		log.Fatal(err)
	}
	url := "http://" + ln.Addr().String() + "/"
	log.Println("Arabul:", url, "fiyat:", fiyat.nered, "kod:", kod.nered)
	go tarayiciAc(url)

	go func() {
		for range time.Tick(5 * time.Second) {
			mu.Lock()
			bos := time.Since(sonNabiz)
			mu.Unlock()
			if bos > 150*time.Second {
				os.Exit(0)
			}
		}
	}()

	log.Fatal(http.Serve(ln, mux))
}
