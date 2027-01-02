(() => {
  const settings = {"storage": "inoarcade.forklift-works.language", "title": "Forklift Works", "exclude": [], "originalCaptures": false};
  const pairs = [
    ["作業音のオン・オフ", "Toggle work sounds"],
    ["作業音", "Work sounds"],
    ["音 ON", "Sound ON"],
    ["前照灯の点灯・消灯（H）", "Toggle headlights (H)"],
    ["ライト", "Lights"],
    ["視点を切り替える", "Change camera view"],
    ["視点：", "View:"],
    ["外観", "Exterior"],
    ["指示書", "Work order"],
    ["操作", "Controls"],
    ["一時停止", "Pause"],
    ["やり直す", "Restart"],
    ["フォークリフト作業場", "Forklift worksite"],
    ["完了確認", "Confirm completion"],
    ["運転席の見回し", "Look around the cab"],
    ["左を見る（J）", "Look left (J)"],
    ["左を見る", "Look left"],
    ["左", "Left"],
    ["正面に戻す（K）", "Face forward (K)"],
    ["正面", "Forward"],
    ["右を見る（L）", "Look right (L)"],
    ["右を見る", "Look right"],
    ["右", "Right"],
    ["見上げる（I）", "Look up (I)"],
    ["上を見る", "Look up"],
    ["上", "Up"],
    ["見下ろす（M）", "Look down (M)"],
    ["下を見る", "Look down"],
    ["下", "Down"],
    ["車体と爪先を真上から見る・タップで拡大", "View the forks from above. Tap to enlarge."],
    ["車体・真上", "Overhead"],
    ["後方映像・タップで拡大", "Rear camera. Tap to enlarge."],
    ["後方・通路", "Rear: aisle"],
    ["後方の足元を見る", "Look down behind the vehicle"],
    ["足元へ", "Rear floor"],
    ["観戦の操作", "Spectator controls"],
    ["等速・2倍速を切り替え", "Switch between normal and double speed"],
    ["1倍速", "1×"],
    ["次のステージ", "Next stage"],
    ["操作入力", "Control input"],
    ["画面の運転操作", "Driving controls"],
    ["前進", "Drive forward"],
    ["左へ操舵", "Steer left"],
    ["右へ操舵", "Steer right"],
    ["後退", "Reverse"],
    ["上げる", "Raise"],
    ["後傾", "Tilt back"],
    ["下げる", "Lower"],
    ["前傾", "Tilt forward"],
    ["水平", "Level"],
    ["前後切替", "Change direction"],
    ["制動", "Brake"],
    ["加速", "Accelerate"],
    ["← アーケードに戻る", "← Back to INO ARCADE"],
    ["3D画面を開始できません。ブラウザーのWebGL設定を確認してください。", "The 3D view failed to start. Check that WebGL is enabled in your browser."],
    ["ゲームを開始できません。", "The game could not start."],
    ["運転席", "Cab"],
    ["俯瞰", "Overhead view"],
    ["自車", "Your forklift"],
    ["置き場所", "Destination"],
    ["後方・足元", "Rear: floor"],
    ["通路へ", "Rear aisle"],
    ["後方の通路を見る", "Look down the aisle behind the vehicle"],
    ["観戦終了", "Stop watching"],
    ["再開", "Resume"],
    ["一人用 3D荷役ゲーム", "Single-player 3D cargo handling"],
    ["爪を合わせ、荷物を持ち上げ、置く順番を決める。挑戦する仕事を選んでください。", "Line up the forks, lift the cargo, and plan what goes where. Choose a job to get started."],
    ["トラック積み込み職人", "Truck Loading"],
    ["後方扉から出せる順に、配送便を組み立てる。", "Load the truck so each delivery can be reached from the rear doors."],
    ["倉庫テトリス", "Warehouse Tetris"],
    ["通路と仮置き場を使い、出庫まで見越して収納する。", "Use aisles and staging areas to store goods and leave room to retrieve them."],
    ["自動運転を眺める", "Watch the forklift at work"],
    ["積み込みから倉庫の出庫まで、全6ステージを続けて観戦。", "Watch all six stages, from truck loading to warehouse retrieval."],
    ["操作と設定", "Controls and settings"],
    ["ステージ選択", "Select a stage"],
    ["個", "items"],
    ["自己ベスト", "Personal best"],
    ["点 ／", "pts /"],
    ["モード選択", "Choose a mode"],
    ["倍速", "× speed"],
    ["自動運転が停止しました", "Automatic operation stopped"],
    ["もう一度観戦", "Watch again"],
    ["作業指示", "Work order"],
    ["配送順", "Delivery order"],
    ["出庫予約", "Retrieval order"],
    ["荷台", "Truck bed"],
    ["保管エリア", "Storage area"],
    ["荷物一覧（", "Cargo list ("],
    ["個）", "items)"],
    ["枠内寸法・耐荷重はこのゲームの規則です。", "Dimensions and load ratings are game rules."],
    ["作業開始", "Start job"],
    ["このステージから観戦", "Watch from this stage"],
    ["観戦に戻る", "Back to spectator view"],
    ["作業に戻る", "Back to work"],
    ["補修する（仮置き区画）", "Repair in the staging area"],
    ["収納を見直す", "Review storage"],
    ["収納を見直し、もう一度収納完了を押してください", "Check your arrangement and confirm storage again."],
    ["音 OFF", "Sound OFF"],
    ["運転と荷役", "Driving and handling"],
    ["前進・後退の加速", "Accelerate forward or in reverse"],
    ["後輪で操舵", "Steer with the rear wheels"],
    ["前後進の切替 ／ 加速 ／ ブレーキ", "Change direction / accelerate / brake"],
    ["爪を上げる ／ 下げる", "Raise / lower the forks"],
    ["後傾 ／ 前傾 ／ 水平に戻す", "Tilt back / tilt forward / level the forks"],
    ["前照灯の点灯・消灯", "Toggle headlights"],
    ["視点切替 ／ 一時停止", "Change view / pause"],
    ["運転席で左右・上下を見る。Kで正面に戻ります。画面をドラッグしても見回せます。", "Look around from the cab. Press K to face forward, or drag anywhere on screen to look around."],
    ["左下で等速と2倍速を切り替えられます。作業を終えると次のステージへ進みます。", "Change between normal and double speed in the lower left. Finish the job to move on."],
    ["走行・昇降・傾斜は同時に操作できます。Gは爪を水平に合わせたい時に使えます。タッチは十字ボタンの上下で前後進、左右で操舵。ゲームパッドの十字キーも同じです。", "Drive, lift and tilt at the same time. Press G to level the forks. On a touch screen or gamepad, use the D-pad to drive and steer."],
    ["戻る", "Back"],
    ["観戦を再開", "Resume watching"],
    ["最初からやり直す", "Restart stage"],
    ["このステージを初期配置に戻します。", "Reset this stage to its initial arrangement."],
    ["個を補修しました", "items repaired"],
    ["傷んだ荷物を青い仮置き枠へ降ろしてください", "Place the damaged cargo in the blue staging area."],
    ["収納を記録しました。次は", "Storage recorded. Next:"],
    ["を黄枠へ", "to the yellow bay"],
    ["作業完了", "Job complete"],
    ["配置を確認", "Check arrangement"],
    ["m ／ 自己ベスト", "m / Personal best"],
    ["点・最短", "pts · Best time"],
    ["保管時の床占有率", "Floor space used"],
    ["% ／ 容積利用率", "% / Volume used"],
    ["%（通路を除く）", "% (excluding aisles)"],
    ["もう一度", "Try again"],
    ["続けて直す", "Keep fixing"],
    ["重大な破損", "Major damage"],
    ["傷がつきました", "Cargo damaged"],
    ["仮置き区画で補修", "Repair in the staging area"],
    ["つ目完了！", "done!"],
    ["全", "All"],
    ["個完了", "items complete"],
    ["」で確認", "to confirm"],
    ["次は", "Next:"],
    ["観戦", "Watching"],
    ["出庫", "Retrieve"],
    ["積載", "Load"],
    ["収納", "Store"],
    ["出庫完了", "Confirm retrieval"],
    ["積み込み完了", "Confirm loading"],
    ["収納完了", "Confirm storage"],
    ["視点を切り替える（現在：", "Switch camera view (current:"],
    ["確認", "Confirm"],
    ["荷受け", "Receiving"],
    ["搬送", "Transport"],
    ["青枠へ運び、荷物を支持面に置く", "Take the cargo to the blue bay and set it down on a supporting surface."],
    ["奥まで差し込み済み", "Forks fully inserted"],
    ["「上げる」で持ち上げる", "Press Raise to lift."],
    ["パレットの正面に合わせる", "Line up with the front of the pallet."],
    ["爪の角度と高さを開口に合わせる", "Match the angle and height of the forks to the openings."],
    ["爪先映像で開口を合わせて、ゆっくり前進", "Use the fork camera to line up with the openings and drive forward slowly."],
    ["矢印の荷物へ", "Follow the arrow to the cargo."],
    ["出庫を確認", "Confirm retrieval"],
    ["出庫完了で採点", "Confirm retrieval to see your score."],
    ["入荷", "Incoming"],
    ["パレットの開口に合わせる", "Align with the pallet openings."],
    ["「水平」で爪の角度を合わせられます", "Press Level to level the forks."],
    ["空きを作る", "Make space."],
    ["Qで少し下げる 搬送中の荷底は床から10〜15 cmが目安", "Lower slightly with Q. Keep the bottom of the load 10–15 cm above the floor when driving."],
    ["枠内", "In the bay"],
    ["荷物が支持面に載るまで下げる", "Lower until the cargo rests on the supporting surface."],
    ["入口は", "Openings are"],
    ["差込完了", "Inserted"],
    ["爪先から", "from the fork tips"],
    ["差込", "Fork insertion"],
    ["爪先は入口付近", "Fork tips near openings"],
    ["矢印の荷物の正面へ", "Drive to the front of the marked cargo."],
    ["入口", "Openings"],
    ["入口の正面に合わせる", "Align with the openings."],
    ["真上映像の白い破線に左右の爪を合わせる", "Use the overhead view to line up both forks with the white dashed lines."],
    ["自動運転を開始", "Start automatic operation"],
    ["保持中", "Load on forks"],
    ["爪先・真上", "Forks: overhead"],
    ["荷物ID・保管枠・後方搬入口の俯瞰図", "Overhead map of cargo IDs, storage bays and the rear entrance"],
    ["通路", "Aisle"],
    ["後方扉", "Rear doors"],
    ["仮置き", "Staging"],
    ["から", "from"],
    ["への配置図", "layout"],
    ["置", "Bay"],
    ["（要補修）", "(repair required)"],
    ["荷物・行先", "Cargo & destinations"],
    ["配置", "Layout"],
    ["荷物の状態", "Cargo condition"],
    ["配送", "Delivery"],
    ["保管", "Storage"],
    ["kg ／ 上積み", "kg / Stack"],
    ["不可", "No"],
    ["最初の荷役例", "Your first lift"],
    ["水平に差し込み、少し上げて後傾。床から荷物の底が10〜15 cm浮く高さで運びます。", "Insert the forks level, raise slightly, then tilt back. Carry the cargo 10–15 cm above the floor."],
    ["高さ", "Height"],
    ["図の青枠でゆっくり下げ、爪を抜きます。", "Lower the cargo slowly into the blue bay, then pull the forks out."],
    ["位置合わせの目安", "Alignment guide"],
    ["上部の爪先・後方モニター", "Fork and rear monitors"],
    ["消音", "Mute"],
    ["音量", "Volume"],
    ["自動", "Auto"],
    ["軽量", "Performance"],
    ["高品質", "High"],
    ["描画品質", "Graphics quality"],
    ["段ボール", "Cardboard boxes"],
    ["空パレット束", "Empty pallet stack"],
    ["木箱", "Wooden crate"],
    ["樹脂コンテナ", "Plastic containers"],
    ["大型機器", "Heavy equipment"],
    ["初回荷役", "First Load"],
    ["4枚のパレットを荷台へ。奥から積むと手前が空きます。", "Load four pallets onto the truck. Start at the far end to keep the rear clear."],
    ["後方扉の配送順", "Rear-Door Delivery"],
    ["配送はA、B、Cの順。奥の荷物を取り出す経路まで考えて積みます。", "Deliver A, B, then C. Leave a route to each earlier delivery as you load the truck."],
    ["混載便", "Mixed Load"],
    ["機器の上は積載不可。左右の重量差を抑え、A便を先に出せるようにします。", "Do not stack on equipment. Balance the weight side to side and keep delivery A accessible."],
    ["通路を残す", "Keep the Aisle Clear"],
    ["床の左右に6個を収納。中央の通路を空け、最後に指定の1個を出庫します。", "Store six items on either side. Leave the center aisle clear and retrieve the marked item last."],
    ["床", "Floor"],
    ["床置きと低層棚", "Floor and Low Racks"],
    ["重量物は床へ、指定品は低層棚へ。出庫予約の順に黄枠へ運びます。", "Store heavy items on the floor and the marked items on low racks. Bring them to the yellow bay in retrieval order."],
    ["棚", "Rack"],
    ["自由", "Free placement"],
    ["傷あり", "Damaged"],
    ["補修済み", "Repaired"],
    ["無傷", "Undamaged"],
    ["支持面に降ろしてください", "Lower onto a supporting surface."],
    ["下の荷物の耐荷重・積み重ね条件を確認してください", "Check the load rating and stacking rules for the cargo underneath."],
    ["運搬中", "In transit"],
    ["出庫済み", "Retrieved"],
    ["出庫枠", "Retrieval bay"],
    ["出庫枠の外", "Outside retrieval bay"],
    ["出庫枠へ戻してください", "Return the item to the retrieval bay."],
    ["出庫対象外", "Wrong item"],
    ["保管枠へ戻してください", "Return the item to its storage bay."],
    ["出庫未受付", "Retrieval not recorded"],
    ["持ち上げて出庫枠に置き直してください", "Lift it and set it down again in the retrieval bay."],
    ["出庫順が違います", "Wrong retrieval order"],
    ["通路を占有", "Blocking the aisle"],
    ["保管枠か仮置き区画へ移してください", "Move the item to a storage bay or staging area."],
    ["仮置き中", "In staging"],
    ["仮置き区画", "Staging area"],
    ["未搬送", "Not transported"],
    ["指定位置の外", "Outside the assigned area"],
    ["荷物全体を荷台の内側へ", "Move the entire item inside the truck bed."],
    ["荷物全体を保管枠の内側へ", "Move the entire item inside a storage bay."],
    ["の保管枠へ移してください", "storage bay"],
    ["高さ超過", "Too high"],
    ["積載高さを超えています", "The load is over the height limit."],
    ["積み直し", "Restack"],
    ["荷物の重なり", "Overlapping cargo"],
    ["と離してください", "Move apart."],
    ["区画の重量超過", "Bay overloaded"],
    ["この区画の上限は", "Bay limit:"],
    ["積載済み", "Loaded"],
    ["トラック荷台", "Truck bed"],
    ["収納済み", "Stored"],
    ["低層棚", "Low rack"],
    ["床の保管枠", "Floor storage bay"],
    ["保管枠", "Storage bay"],
    ["保管枠へ戻す", "Return to storage bay"],
    ["が見つかりません", "not found"],
    ["指示書とIDが一致しません", "The ID does not match the work order."],
    ["指示書の配送先・保管先と異なります", "The delivery or storage location does not match the work order."],
    ["重大な破損。仮置き区画で補修してください", "Major damage. Repair the cargo in the staging area."],
    ["出庫区画へ戻してください", "Return the item to the retrieval area."],
    ["荷台の線の内側に全体を収めてください", "Keep the entire load inside the lines on the truck bed."],
    ["の保管枠に全体を収めてください", ": keep the entire item within its storage bay."],
    ["と重なっています", "is overlapping."],
    ["の時に後方扉まで通れません。手前か別の列へ", ": no route to the rear doors. Move the item closer to the doors or to another row."],
    ["中央通路の奥から入口まで通れません。仮置き場を使って通路を開けてください", "The center aisle is blocked. Use the staging area to open a route to the entrance."],
    ["通路を占有しています", "The aisle is blocked."],
    ["出庫口への経路を確保してください", "Leave a route to the retrieval exit."],
    ["区画の重量上限は", "Bay weight limit:"],
    ["kg です", "kg"],
    ["出庫予約を順番に完了してください", "Complete the retrieval orders in sequence."],
    ["積載上限", "Load limit:"],
    ["kg を超えています", "kg exceeded"],
    ["荷重が片寄っています。重い荷物を反対側へ移してください", "The load is uneven. Move heavy items to the other side."],
    ["指示と数量", "Work order and quantity"],
    ["配送経路", "Delivery access"],
    ["重量配分・安定", "Weight balance and stability"],
    ["作業品質", "Handling quality"],
    ["時間と走行距離", "Time and distance"],
    ["入出庫指示", "Receiving and retrieval orders"],
    ["出庫経路", "Retrieval access"],
    ["保管枠の利用", "Use of storage bays"],
    ["積み直しと走行", "Restacking and travel"],
    ["爪が床面に接触", "Forks touching the floor"],
    ["荷物の正面へ", "Drive in front of the cargo."],
    ["入口に正対", "Face the openings squarely."],
    ["入口は左", "Openings are to the left."],
    ["入口は右", "Openings are to the right."],
    ["角度を開口に合わせる", "Match the fork angle to the openings."],
    ["高すぎる ↓", "Too high ↓"],
    ["低すぎる ↑", "Too low ↑"],
    ["そのまま直進", "Drive straight ahead."],
    ["作業場の境界", "Worksite boundary"],
    ["床面", "Floor"],
    ["の", "of"],
    ["に接触", "contact"],
    ["衝突", "Collision"],
    ["次の入荷は", "Next item:"],
    ["上の荷物を先に降ろす", "Remove the item on top first."],
    ["荷台の内側まで運んでから降ろす", "Drive inside the truck bed before unloading."],
    ["▼ 後退", "▼ Reverse"],
    ["▲ 前進", "▲ Forward"],
    ["◀ 左操舵", "◀ Steer left"],
    ["▶ 右操舵", "▶ Steer right"],
    ["荷揺れ", "Load swaying"],
    ["荷揺れ 減速して旋回", "Load swaying. Slow down before turning."],
    ["を支持面に降ろしてください", ": lower onto a supporting surface."],
    ["出庫指示", "Retrieval order"],
    ["進路が塞がれています", "The path is blocked."],
    ["荷役位置に合わせられませんでした", "Could not align at the handling position."],
    ["爪を後傾できませんでした", "Could not tilt the forks back."],
    ["爪を差し込む", "Insert forks"],
    ["少し持ち上げて後傾", "Lift slightly and tilt back"],
    ["パレットを持ち上げられませんでした", "Could not lift the pallet."],
    ["棚からゆっくり抜く", "Pull out of the rack slowly."],
    ["停止して置き面の高さに合わせる", "Stop and match the surface height."],
    ["ゆっくり差し出す", "Extend slowly."],
    ["水平に戻して静かに置く", "Level the forks and lower gently."],
    ["指定位置に降ろせませんでした", "Could not place the item in the assigned position."],
    ["爪を抜いて後退", "Pull out the forks and reverse."],
    ["荷台へ運搬", "Transport to truck bed"],
    ["棚へ運搬", "Transport to rack"],
    ["床の保管枠へ運搬", "Transport to floor storage bay"],
    ["荷物が保管枠から出ています", "The cargo is sticking out of its bay."],
    ["次のパレットへ移動", "Move to the next pallet."],
    ["出庫する荷物へ移動", "Move to the item for retrieval."],
    ["出庫枠へ運搬", "Transport to retrieval bay"],
    ["出庫を確認できませんでした", "Retrieval could not be confirmed."],
    ["点", "pts"],
    ["荷台左端", "Left edge of truck bed"],
    ["荷台右端", "Right edge of truck bed"],
    ["荷台前壁", "Front wall of truck bed"],
    ["ドック端", "Dock edge"],
    ["保管区画の奥壁", "Back wall of storage area"],
    ["保管区画の側壁", "Side wall of storage area"],
    ["視点を切り替える（現在：◇）", "Change camera view (current: {1})"],
    ["荷物一覧（◇個）", "Cargo list ({1} items)"],
    ["次は ◇", "Next: {1}"],
    ["◇個を補修しました", "Repaired {1} items."],
    ["◇個完了", "{1} items complete"],
    ["全◇個完了", "All {1} items complete"],
    ["◇つ目完了！", "Item {1} complete!"],
    ["◇を黄枠へ", "Take {1} to the yellow bay."],
    ["◇を支持面に降ろしてください", "Lower {1} onto a supporting surface."],
    ["◇ が見つかりません", "{1} not found."],
    ["高さ ◇", "Height {1}"],
    ["◇に接触", "Contact with {1}"],
    ["◇ ／ 自己ベスト ◇", "{1} / Best: {2}"],
    ["◇の保管枠に全体を収めてください", "Keep the entire load inside storage bay {1}."],
    ["携帯用の運転操作", "Touch driving controls"],
    ["◇ 初回荷役", "{1} First Load"],
    ["観戦 ◇ 初回荷役", "Watching: {1} First Load"],
    ["◇ 後方扉の配送順", "{1} Rear-Door Delivery"],
    ["観戦 ◇ 後方扉の配送順", "Watching: {1} Rear-Door Delivery"],
    ["◇ 混載便", "{1} Mixed Load"],
    ["観戦 ◇ 混載便", "Watching: {1} Mixed Load"],
    ["◇ 通路を残す", "{1} Keep the Aisle Clear"],
    ["観戦 ◇ 通路を残す", "Watching: {1} Keep the Aisle Clear"],
    ["◇ 床置きと低層棚", "{1} Floor and Low Racks"],
    ["観戦 ◇ 床置きと低層棚", "Watching: {1} Floor and Low Racks"],
    ["◇ / ◇ 積載", "{1} / {2} loaded"],
    ["◇ / ◇ 収納", "{1} / {2} stored"],
    ["◇ / ◇ 出庫", "{1} / {2} retrieved"],
    ["◇個 ◇", "{1} items · {2}"],
    ["搬送 ◇", "Transport {1}"],
    ["入荷 ◇", "Incoming {1}"],
    ["出庫 ◇", "Retrieve {1}"],
    ["爪先から ◇", "{1} from fork tips"]
  ];
(() => {
  'use strict';

  const url = new URL(location.href);
  const requested = url.searchParams.get('lang');
  let lang = requested === 'en' ? 'en' : 'ja';
  try {
    if (requested === 'ja' || requested === 'en') localStorage.setItem(settings.storage, requested);
    else if (localStorage.getItem(settings.storage) === 'en') lang = 'en';
  } catch {}
  const english = lang === 'en';
  document.documentElement.lang = lang;
  const japanese = /[ぁ-んァ-ヶ一-龠]/;
  const normalize = text => text.trim().replace(/\s+/gu, ' ');
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dictionary = new Map(pairs.filter(([source]) => !source.includes('◇')));
  const templates = pairs.filter(([source]) => source.includes('◇'))
    .sort((a,b) => b[0].replaceAll('◇','').length - a[0].replaceAll('◇','').length)
    .map(([source,target]) => [new RegExp('^' + source.split('◇').map(escape).join('(.*?)') + '$','u'), target]);
  // Units and short labels that may carry a numeric value are matched in their own context.
  const units = [
    [/([0-9.]+)\s*ノット/gu,'$1 kn'],[/([0-9.]+)\s*秒/gu,'$1 s'],
    [/([0-9.]+)\s*分/gu,'$1 min'],[/([0-9.]+)\s*点/gu,'$1 pts'],
    [/([0-9.]+)\s*倍速?/gu,'$1×'],[/([0-9.]+)\s*隻/gu,'$1 ships'],
  ];

  const cached=new Map();
  function translate(source, depth = 0) {
    if (!english || typeof source !== 'string' || !japanese.test(source)) return source;
    if (depth || source.length>500) return render(source,depth);
    if (!cached.has(source)) {
      if(cached.size>=1600)cached.clear();
      cached.set(source,render(source,0));
    }
    return cached.get(source);
  }

  function render(source,depth) {
    if (!english || typeof source !== 'string' || !japanese.test(source)) return source;
    const value = normalize(source);
    if (dictionary.has(value)) return dictionary.get(value);
    if (depth < 2) for (const [pattern,target] of templates) {
      const match = value.match(pattern);
      if (match) return target.replace(/\{(\d+)\}/g, (_,i) => settings.originalCaptures ? (match[Number(i)] ?? '') : translate(match[Number(i)] ?? '', depth+1));
    }
    // Intermediate fragments in counters and HUDs are deliberately kept out of the sentence table.
    let updated=source;
    for (const [pattern,replacement] of units) updated=updated.replace(pattern,replacement);
    const parts = updated.split(/(\s+[｜／・·/]\s+|\n)/u);
    if (parts.length > 1 && depth<2) updated=parts.map((part,i) => {
      if(i%2)return part;
      const text=translate(part,depth+1);
      return text===part?part:part.match(/^\s*/u)[0]+text+part.match(/\s*$/u)[0];
    }).join('');
    return updated;
  }
  window.arcadeText = translate;

  function switchLanguage() {
    const next = english ? 'ja' : 'en';
    try { localStorage.setItem(settings.storage, next); } catch {}
    url.searchParams.set('lang', next);
    location.replace(url);
  }

  const excluded = ['script','style','code','kbd','[contenteditable]','[data-arcade-original]',...settings.exclude].join(',');
  const attributes = ['alt','aria-label','placeholder','title'];
  function textNode(node) {
    if (!node.parentElement || node.parentElement.closest('textarea,'+excluded)) return;
    const next = translate(node.data);
    if (node.data === next) return;
    const option = node.parentElement.closest('option');
    if (option && !option.hasAttribute('value')) option.setAttribute('value',option.value);
    const lead = node.data.match(/^\s*/u)[0], tail = node.data.match(/\s*$/u)[0];
    node.data = lead + next.trim() + tail;
  }
  function labelElement(el) {
    if (el.closest(excluded)) return;
    for (const name of attributes) {
      const before = el.getAttribute(name);
      if (before === null) continue;
      const after = translate(before);
      if (before !== after) el.setAttribute(name, after);
    }
  }
  function walk(parent) {
    if (parent.nodeType === Node.TEXT_NODE) { textNode(parent); return; }
    if (parent.nodeType !== Node.ELEMENT_NODE || parent.matches(excluded)) return;
    labelElement(parent);
    for (const child of Array.from(parent.childNodes)) walk(child);
  }
  function start() {
    for (const button of document.querySelectorAll('[data-arcade-language]')) {
      button.textContent = english ? '日本語' : 'English';
      button.lang = english ? 'ja' : 'en';
      button.addEventListener('click', switchLanguage);
    }
    if (!english) return;
    document.title = settings.title;
    walk(document.body);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') textNode(record.target);
        else if (record.type === 'attributes') labelElement(record.target);
        else for (const child of record.addedNodes) walk(child);
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  }
  document.addEventListener('DOMContentLoaded',start,{once:true});
})();
})();
