{{- $event := site.Data.event -}}
{{- $phaseCfg := index $event.phases $event.phase -}}
{{- $bannerKey := "banner-closed" -}}
{{- if and $phaseCfg $phaseCfg.bannerKey -}}
  {{- $bannerKey = $phaseCfg.bannerKey -}}
{{- else if site.Params.banner -}}
  {{- $bannerKey = site.Params.banner.key | default "banner-closed" -}}
{{- end -}}
(function () {
  try {
    if (localStorage.getItem('{{ $bannerKey }}') === "0") {
      document.documentElement.classList.add("hextra-banner-hidden");
    }
  } catch (_) {}
})();
