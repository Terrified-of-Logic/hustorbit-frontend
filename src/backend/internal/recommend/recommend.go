// Package recommend scores competitions against one student profile. Home cards
// and the competition list both rank through it, so the rules exist once.
package recommend

import (
	"fmt"
	"slices"
	"strings"

	"hustorbit-backend/internal/textmatch"
)

const (
	// comfortableWeeklyHours is the weekly effort the catalog's prep weeks assume.
	comfortableWeeklyHours = 6.0
	// unknownScore keeps an unverified or unfilled component from tilting the fit either way.
	unknownScore = 0.5

	recognitionListed     = "listed"
	recognitionApplicable = "applicable"
	recognitionExcluded   = "excluded"
	recognitionReference  = "reference"

	teamIndividual = "individual"
	teamTeam       = "team"
	teamEither     = "either"
)

// aliasGroups fold synonyms onto the first label, so HPC、超算 and 高性能计算
// count as one interest.
// aliasGroups fold synonyms onto the first label, so HPC、超算 and 高性能计算
// count as one interest. 只有同一件事的不同叫法才并组，避免把无关方向搅在一起。
var aliasGroups = [...][]string{
	{"超算", "HPC", "高性能计算", "超级计算", "高性能计算集群"},
	{"程序设计", "算法", "编程", "软件开发", "算法设计", "计算机"},
	{"数模", "数学建模", "数学与建模", "交叉学科建模"},
	{"人工智能", "AI", "机器学习", "深度学习", "智能"},
	{"数据分析", "数据科学", "大数据", "数据处理"},
	{"科研", "学术", "论文", "科研训练"},
	{"电子", "硬件", "电路", "嵌入式", "集成电路", "芯片", "电子设计", "电子与信息工程"},
	{"机器人", "自动化", "控制", "机械", "机械设计"},
	{"设计", "数字设计", "创意设计", "视觉设计", "工业设计"},
	{"写作", "英文写作", "征文", "翻译", "演讲", "辩论"},
	{"创新创业", "创业", "商业", "商赛", "电子商务", "商业实践", "就业"},
	{"摄影", "视频", "影像"},
	{"音乐", "声乐", "器乐"},
	{"运动", "体育", "球类"},
}

var aliases = func() map[string]string {
	folded := make(map[string]string)
	for _, group := range aliasGroups {
		for _, label := range group {
			folded[textmatch.Normalize(label)] = group[0]
		}
	}
	return folded
}()

// Student is the profile input the ranking reads. Empty fields are unknown.
type Student struct {
	Grade               string
	Major               string
	Interests           []string
	WeeklyHours         *float64
	TeamPreference      string
	WantsRecommendation *bool
}

// Competition is the catalog input the ranking reads.
type Competition struct {
	Topics []string
	// Category is the catalog's competition category（计算机与信息技术、生命科学…）, used for major fit.
	Category       string
	EligibleGrades []string
	// TeamMode is individual, team, either, or empty when unverified.
	TeamMode string
	// PrepWeeks is the suggested preparation time; nil when unverified.
	PrepWeeks *int
	// DaysToDeadline counts calendar days until registration closes; nil when unannounced.
	DaysToDeadline *int
	// Recognition is listed, applicable, reference, excluded, or empty when unverified.
	Recognition string
}

// Result is one scored competition. An ineligible competition is only returned
// so a browsing list can flag it; recommendations drop it.
type Result struct {
	Eligible bool
	// Fit is the 0–100 suitability score.
	Fit int
	// Reason is one plain sentence: what matches, then what works against it.
	Reason string
	// Unknowns lists missing competition facts.
	Unknowns []string
}

// component is one scored dimension of the fit.
type component struct {
	id    componentKind
	score float64
	// matches and caveats are sentence fragments; caveats read after 「但」.
	matches []string
	caveats []string
	unverif []string
}

// Topic returns the canonical label for a competition topic or a student interest.
func Topic(label string) string {
	if canonical, ok := aliases[textmatch.Normalize(label)]; ok {
		return canonical
	}
	return strings.TrimSpace(label)
}

// Similarity matches normalized topics and explicit synonyms.
func Similarity(left, right string) float64 {
	key := textmatch.Normalize(Topic(left))
	if key != "" && key == textmatch.Normalize(Topic(right)) {
		return 1
	}
	return 0
}

// TeamPreference folds a free-text preference onto individual, team, either,
// or empty when the text names no preference.
func TeamPreference(value string) string {
	normalized := textmatch.Normalize(value)
	switch {
	case normalized == "":
		return ""
	case containsAny(normalized, "都可以", "都行", "皆可", "个人或组队", "either", "both"):
		return teamEither
	case containsAny(normalized, "单人", "个人", "一个人", "solo", "individual"):
		return teamIndividual
	case containsAny(normalized, "组队", "团队", "小组", "team"):
		return teamTeam
	}
	return ""
}

// Rank scores one competition for one student. Only an official eligibility
// mismatch makes a competition ineligible; unverified data is reported as
// unknown and scored neutrally.
func Rank(student Student, competition Competition) Result {
	if len(competition.EligibleGrades) > 0 && student.Grade != "" &&
		!slices.Contains(competition.EligibleGrades, student.Grade) {
		return Result{Eligible: false, Reason: fmt.Sprintf("仅限%s参加，你目前不符合条件",
			strings.Join(competition.EligibleGrades, "、")), Unknowns: []string{}}
	}
	parts := []component{
		interestComponent(student, competition),
		majorComponent(student, competition),
		recognitionComponent(student, competition),
		teamComponent(student, competition),
		timeComponent(student, competition),
	}
	result := Result{Eligible: true, Unknowns: []string{}}
	if len(competition.EligibleGrades) == 0 {
		result.Unknowns = append(result.Unknowns, "年级资格待核实")
	}
	matches, caveats := []string{}, []string{}
	for _, part := range parts {
		matches = append(matches, part.matches...)
		caveats = append(caveats, part.caveats...)
		result.Unknowns = append(result.Unknowns, part.unverif...)
	}
	fit := 0.0
	for _, part := range parts {
		fit += part.score * weight(part.id, student.WantsRecommendation)
	}
	result.Fit = int(fit*100 + 0.5)
	result.Reason = sentence(matches, caveats)
	return result
}

// weight returns the share of the fit one component carries. The recognition
// share follows the student's recommendation intent; what it gives up goes to
// interest when the student wants recommendation and to team fit when not.
func weight(kind componentKind, intent *bool) float64 {
	interest, major, recognition, team := 0.35, 0.15, 0.18, 0.09
	switch {
	case intent == nil:
	case *intent:
		interest, major, recognition = 0.30, 0.15, 0.32
	default:
		interest, major, recognition, team = 0.38, 0.14, 0.05, 0.15
	}
	switch kind {
	case kindInterest:
		return interest
	case kindMajor:
		return major
	case kindRecognition:
		return recognition
	case kindTeam:
		return team
	default:
		return 1 - interest - major - recognition - team
	}
}

type componentKind int

const (
	kindInterest componentKind = iota
	kindMajor
	kindRecognition
	kindTeam
	kindTime
)

func interestComponent(student Student, competition Competition) component {
	part := component{id: kindInterest, score: unknownScore}
	if len(competition.Topics) == 0 {
		part.unverif = append(part.unverif, "比赛方向待核实")
		return part
	}
	if len(student.Interests) == 0 {
		return part
	}
	part.score = 0
	// 同一方向可能既是兴趣又是比赛主题：按最强的一对算分，理由里用比赛方向的规范叫法。
	best, bestInterest, bestTopic := 0.0, "", ""
	for _, topic := range competition.Topics {
		for _, interest := range student.Interests {
			if similarity := Similarity(interest, topic); similarity > best {
				best, bestInterest, bestTopic = similarity, interest, Topic(topic)
			}
		}
	}
	part.score = best
	switch {
	case best >= 1:
		part.matches = append(part.matches, "匹配"+strings.TrimSpace(bestTopic)+"兴趣")
	case best > 0:
		part.matches = append(part.matches, "方向"+strings.TrimSpace(bestTopic)+"与「"+strings.TrimSpace(bestInterest)+"」接近")
	}
	return part
}

// majorAffinity maps a major's name onto the competition category/topic
// vocabulary, so 计算机专业 sees 计算机与信息技术类赛事更对路、生命科学类降权。
var majorAffinity = [...][]string{
	{"计算机", "软件", "计算机", "软件", "程序", "算法", "人工智能", "数据", "信息", "网络", "安全", "建模"},
	{"人工智能", "自动化", "人工智能", "自动化", "机器人", "控制", "智能", "算法"},
	{"电子", "通信", "集成电路", "微电子", "电子", "通信", "信息", "电路", "芯片", "集成电路", "信号"},
	{"电气", "电气", "电力", "能源", "电子", "电机"},
	{"机械", "车辆", "船舶", "航空", "机械", "机器人", "制造", "结构", "车辆", "船舶", "航空", "力学"},
	{"数学", "统计", "数学", "建模", "统计", "数据", "算法"},
	{"物理", "光学", "光电", "物理", "光学", "光电", "材料"},
	{"生命", "生物", "医学", "临床", "口腔", "药学", "护理", "公共卫生",
		"生命", "生物", "医学", "健康", "临床", "药学", "护理"},
	{"化学", "化工", "材料", "环境", "能源", "化学", "化工", "材料", "环境", "能源", "生态"},
	{"土木", "水利", "建筑", "规划", "交通", "土木", "水利", "建筑", "规划", "结构", "交通", "城市"},
	{"经济", "金融", "管理", "会计", "工商", "经济", "金融", "管理", "商业", "创业", "市场", "会计"},
	{"新闻", "传播", "中文", "外语", "英语", "翻译", "新闻", "传播", "写作", "媒体", "英语", "翻译", "演讲", "辩论"},
	{"设计", "艺术", "音乐", "设计", "创意", "艺术", "音乐", "视觉", "摄影"},
	{"法学", "社会", "哲学", "教育", "法律", "法学", "社会", "教育", "辩论", "公益"},
}

// majorKeywords returns the competition-side keywords for a major name.
// The first row whose first entries appear in the major name wins.
func majorKeywords(major string) []string {
	normalized := textmatch.Normalize(major)
	for _, row := range majorAffinity {
		for _, trigger := range row[:len(row)/2] {
			if strings.Contains(normalized, textmatch.Normalize(trigger)) {
				return row[len(row)/2:]
			}
		}
	}
	return nil
}

// majorComponent scores whether the competition speaks to the student's major.
// It reads the catalog category（计算机与信息技术、生命科学…）而不是方向标签，
// 方向标签用来看兴趣，类目才代表赛事面向的学科。
func majorComponent(student Student, competition Competition) component {
	part := component{id: kindMajor, score: unknownScore}
	major := strings.TrimSpace(student.Major)
	category := strings.TrimSpace(competition.Category)
	if major == "" || category == "" {
		return part
	}
	keywords := majorKeywords(major)
	if len(keywords) == 0 {
		return part
	}
	normalized := textmatch.Normalize(category)
	for _, keyword := range keywords {
		if strings.Contains(normalized, textmatch.Normalize(keyword)) {
			part.score = 1
			part.matches = append(part.matches, "和"+major+"专业方向一致")
			return part
		}
	}
	part.score = 0.2
	part.caveats = append(part.caveats, "赛事类目和"+major+"专业不直接相关")
	return part
}

func recognitionComponent(student Student, competition Competition) component {
	part := component{id: kindRecognition, score: unknownScore}
	switch competition.Recognition {
	case recognitionListed, recognitionApplicable:
		part.score = 1
		part.matches = append(part.matches, "本院推免细则列明，获奖后按条件认定")
		if student.WantsRecommendation != nil && !*student.WantsRecommendation {
			part.caveats = append(part.caveats, "你暂不考虑推免")
		}
	case recognitionReference:
		part.matches = append(part.matches, "本院往届加分细则列明，可作参考")
	case recognitionExcluded:
		part.score = 0
		part.caveats = append(part.caveats, "本院推免细则明确排除该赛事")
	}
	return part
}

func teamComponent(student Student, competition Competition) component {
	part := component{id: kindTeam, score: unknownScore}
	mode := competition.TeamMode
	if mode != teamIndividual && mode != teamTeam && mode != teamEither {
		part.unverif = append(part.unverif, "组队方式待核实")
		return part
	}
	preference := TeamPreference(student.TeamPreference)
	if preference == "" {
		return part
	}
	switch {
	case mode == teamEither:
		part.score = 1
		part.matches = append(part.matches, "个人或组队都可以")
	case preference == teamEither, preference == mode:
		part.score = 1
		if mode == teamTeam {
			part.matches = append(part.matches, "需要组队，符合你的偏好")
		} else {
			part.matches = append(part.matches, "个人参赛，符合你的偏好")
		}
	case preference == teamIndividual:
		part.score = 0
		part.caveats = append(part.caveats, "你偏好单人，这场需要组队")
	default:
		part.score = 0
		part.caveats = append(part.caveats, "你偏好组队，这场只能个人参赛")
	}
	return part
}

func timeComponent(student Student, competition Competition) component {
	part := component{id: kindTime, score: unknownScore}
	scores := []float64{}
	if competition.PrepWeeks != nil && *competition.PrepWeeks > 0 && competition.DaysToDeadline != nil {
		days, weeks := max(*competition.DaysToDeadline, 0), *competition.PrepWeeks
		scores = append(scores, min(1, float64(days)/float64(weeks*7)))
		if days < weeks*7 {
			part.caveats = append(part.caveats, fmt.Sprintf("距报名截止仅剩 %d 天，建议备赛 %d 周，时间偏紧", days, weeks))
		} else {
			part.matches = append(part.matches, fmt.Sprintf("距报名截止还有 %d 天，建议备赛 %d 周", days, weeks))
		}
	}
	if student.WeeklyHours != nil {
		hours := *student.WeeklyHours
		scores = append(scores, min(1, hours/comfortableWeeklyHours))
		if hours < comfortableWeeklyHours {
			part.caveats = append(part.caveats, fmt.Sprintf("你每周可投入 %s 小时，备赛时间偏紧", formatHours(hours)))
		}
	}
	if len(scores) > 0 {
		total := 0.0
		for _, score := range scores {
			total += score
		}
		part.score = total / float64(len(scores))
	}
	return part
}

// sentence reads the fragments as one line: matches first, then the caveats
// after a single 「但」. With nothing to say it returns an empty string, because
// the ranking does not know whether registration is open.
func sentence(matches, caveats []string) string {
	if len(matches) == 0 && len(caveats) == 0 {
		return ""
	}
	text := strings.Join(matches, "，")
	if len(caveats) == 0 {
		return text
	}
	if text != "" {
		text += "，但"
	}
	return text + strings.Join(caveats, "，")
}

func containsAny(value string, needles ...string) bool {
	for _, needle := range needles {
		if strings.Contains(value, textmatch.Normalize(needle)) {
			return true
		}
	}
	return false
}

func formatHours(hours float64) string {
	if hours == float64(int(hours)) {
		return fmt.Sprintf("%d", int(hours))
	}
	return fmt.Sprintf("%.1f", hours)
}
