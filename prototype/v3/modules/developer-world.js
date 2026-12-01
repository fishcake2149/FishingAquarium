(function (root) {
  const { DEFAULTS, FIELDS, load, save } = root.FishingAquariumWeatherLighting;

  function mount(panel) {
    const storage = () => root.localStorage;
    let presets = load(storage);
    let drafts = { ...presets };
    const select = panel.querySelector('#developerWeather');
    const preview = panel.querySelector('#developerWeatherPreview');
    const status = panel.querySelector('[role="status"]');
    const fields = panel.querySelector('.developer-weather-fields');
    const controls = Object.entries(FIELDS).map(([key, { label, min, max, unit }]) => {
      const row = document.createElement('label');
      row.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}"><output></output>`;
      fields.append(row);
      const slider = row.querySelector('input');
      const output = row.querySelector('output');
      function display(value) {
        slider.value = value;
        output.value = `${value}${unit}`;
        slider.setAttribute('aria-valuetext', output.value);
      }
      slider.addEventListener('input', () => {
        const weather = select.value;
        drafts[weather] = { ...drafts[weather], [key]: Number(slider.value) };
        preview.checked = true;
        display(slider.value);
        status.textContent = '미리보기 · 변경 사항을 저장할 수 있습니다.';
      });
      return { key, display };
    });

    function refresh() {
      for (const { key, display } of controls) display(drafts[select.value][key]);
    }
    function persist(next, message) {
      try {
        save(storage, next);
        presets = next;
        status.textContent = message;
      } catch {
        status.textContent = '브라우저에 저장하지 못했습니다. 현재 탭에서는 미리보기를 계속할 수 있습니다.';
      }
    }
    select.addEventListener('change', () => {
      preview.checked = true;
      status.textContent = '선택한 날씨를 미리 봅니다.';
      refresh();
    });
    panel.querySelector('#saveDeveloperWeather').addEventListener('click', () => {
      const weather = select.value;
      persist({ ...presets, [weather]: drafts[weather] }, '선택한 날씨의 프리셋을 저장했습니다.');
    });
    panel.querySelector('#resetDeveloperWeather').addEventListener('click', () => {
      const weather = select.value;
      drafts[weather] = DEFAULTS[weather];
      preview.checked = true;
      refresh();
      persist({ ...presets, [weather]: DEFAULTS[weather] }, '선택한 날씨를 기본값으로 복원했습니다.');
    });
    refresh();
    panel.hidden = false;

    return {
      activeWeather: actual => panel.open && preview.checked ? select.value : actual,
      profile: weather => panel.open && preview.checked ? drafts[weather] : presets[weather],
      isEditing: target => panel.contains(target)
    };
  }

  root.FishingAquariumDeveloperWorld = { mount };
})(globalThis);
