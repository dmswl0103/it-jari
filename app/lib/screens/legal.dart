// 이용약관 · 개인정보처리방침 — 초안 (웹 LegalPages 와 같은 내용)
import 'package:flutter/material.dart';

import '../core/domain.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

class _Doc extends StatelessWidget {
  final String title;
  final List<(String, String)> articles;
  const _Doc(this.title, this.articles);
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: const Color(0xFFFFF4E5), borderRadius: BorderRadius.circular(16)),
            child: const Text('초안이에요. 정식 출시 전에 법률 검토를 받아 고칠 예정이에요.', style: TextStyle(color: Color(0xFF9A5B00), fontWeight: FontWeight.w600)),
          ),
          const SizedBox(height: 20),
          for (final (h, b) in articles) ...[
            Text(h, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: C.brand)),
            const SizedBox(height: 6),
            Text(b, style: const TextStyle(height: 1.6)),
            const SizedBox(height: 20),
          ],
        ]),
      );
}

class TermsScreen extends StatelessWidget {
  const TermsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final fee = brokerageRules.first;
    return _Doc('이용약관', [
      ('1. 서비스', '잇-자리는 강화군에서 은퇴하려는 사장님의 가게(자리·단골·설비·방식)를 이어받을 사람과 연결하는 서비스예요.'),
      ('2. 회원', '청년(이어받을 사람)과 사장님(넘길 사람)으로 가입해요. 사장님 대신 상인회 간사님이나 가족이 가입할 수 있어요. 남의 정보로 가입하거나 거짓 정보를 올리면 이용을 막을 수 있어요.'),
      ('3. 가게 정보의 공개', "가게는 코디네이터가 확인한 뒤 이름 없이 요약만 올라가요. 매출·임대 조건은 사장님이 '정보 공개'를 누른 상대에게만 보여요. 받은 정보는 이어받기를 검토하는 데에만 쓰고, 다른 사람에게 넘기면 안 돼요."),
      (
        '4. 요금',
        '이어받기가 성사되면 양도대금의 ${fee.ratePercent.toStringAsFixed(0)}%(최소 ${formatWon(fee.minWon)})를 중개료로 받아요. 사장님과 청년이 각각 내요. 성사되지 않으면 비용은 없어요.\n'
            '상위 노출(광고)은 ${adPlans.values.map((p) => '${p.label} ${formatWon(p.priceWon)}').join(', ')}이에요. 입금을 확인한 때부터 시작돼요.\n'
            '부동산 임대차 계약은 잇-자리가 아니라 제휴 공인중개사가 진행하고, 그 중개보수는 공인중개사에게 따로 내요.'
      ),
      ('5. 책임', "잇-자리는 정보 확인과 연결을 돕지만, 최종 계약은 당사자끼리 맺어요. '사장님 말씀'·'미확인' 표시가 붙은 내용은 직접 확인해 주세요."),
    ]);
  }
}

class PrivacyScreen extends StatelessWidget {
  const PrivacyScreen({super.key});
  @override
  Widget build(BuildContext context) => const _Doc('개인정보처리방침', [
        ('1. 모으는 정보', '필수: 이메일, 비밀번호(암호화해서 저장), 이름 또는 닉네임\n선택: 휴대폰 번호\n이용하면서 생기는 정보: 올린 가게 정보, 대화 내용, 고른 조건, 화면 이용 기록(이름 없이)'),
        ('2. 쓰는 곳', '회원 확인, 가게와 사람 연결, 대화, 코디네이터의 확인 연락, 요금 정산, 서비스 개선'),
        ('3. 보관 기간', '탈퇴하면 이름·연락처·이메일을 바로 지워요. 다만 계약·대금 정산 기록은 전자상거래법에 따라 5년 동안 보관해요.'),
        ('4. 다른 사람에게 주는 경우', '대화 상대에게는 닉네임만 보여요(사장님은 가게 별칭으로). 법에 따른 요청이 아니면 다른 곳에 주지 않아요.'),
        ('5. 문의', '개인정보 담당: 팀 인잇 (연락처는 출시 전에 적을 예정)'),
      ]);
}

class LegalLinks extends StatelessWidget {
  const LegalLinks({super.key});
  @override
  Widget build(BuildContext context) => Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        TextButton(onPressed: () => push(context, const TermsScreen()), child: const Text('이용약관', style: TextStyle(fontSize: 12, color: C.sub))),
        const Text('·', style: TextStyle(color: C.sub)),
        TextButton(onPressed: () => push(context, const PrivacyScreen()), child: const Text('개인정보처리방침', style: TextStyle(fontSize: 12, color: C.sub, fontWeight: FontWeight.w700))),
      ]);
}
